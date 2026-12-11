import { db } from "@/server/db";

export type DashboardRange = "today" | "7d" | "30d" | "month" | "all";

function casablancaDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

function startOfCasablancaDay(date: Date) {
  const { year, month, day } = casablancaDateParts(date);
  const approximate = new Date(Date.UTC(year, month - 1, day));
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(approximate);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(local.find((part) => part.type === type)?.value);
  const represented = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  return new Date(
    approximate.getTime() - (represented - approximate.getTime()),
  );
}

function rangeStart(range: DashboardRange, now: Date) {
  if (range === "all") return undefined;
  if (range === "today") return startOfCasablancaDay(now);
  if (range === "month") {
    const parts = casablancaDateParts(now);
    return startOfCasablancaDay(
      new Date(Date.UTC(parts.year, parts.month - 1, 1, 12)),
    );
  }
  const days = range === "7d" ? 6 : 29;
  return startOfCasablancaDay(new Date(now.getTime() - days * 86_400_000));
}

export async function getDashboardData(
  range: DashboardRange = "30d",
  now = new Date(),
) {
  const start = rangeStart(range, now);
  const periodWhere = start ? { createdAt: { gte: start } } : {};
  const today = startOfCasablancaDay(now);
  const [
    orders,
    ordersToday,
    statusGroups,
    ordered,
    delivered,
    collected,
    profit,
    lowStock,
    topProducts,
    byCity,
    recentOrders,
  ] = await Promise.all([
    db.order.findMany({
      where: periodWhere,
      select: { createdAt: true, totalAmount: true, status: true },
    }),
    db.order.count({ where: { createdAt: { gte: today } } }),
    db.order.groupBy({
      by: ["status"],
      where: periodWhere,
      _count: { _all: true },
    }),
    db.order.aggregate({
      where: periodWhere,
      _sum: { totalAmount: true },
      _avg: { totalAmount: true },
      _count: { _all: true },
    }),
    db.order.aggregate({
      where: { ...periodWhere, status: "DELIVERED" },
      _sum: { totalAmount: true },
    }),
    db.order.aggregate({
      where: { ...periodWhere, paymentStatus: "PAID" },
      _sum: { totalAmount: true },
    }),
    db.order.aggregate({
      where: periodWhere,
      _sum: { estimatedProfitAmount: true },
    }),
    db.product.findMany({
      where: { status: "ACTIVE", stockQuantity: { lte: 5 } },
      select: { id: true, name: true, sku: true, stockQuantity: true },
      orderBy: { stockQuantity: "asc" },
      take: 8,
    }),
    db.orderItem.groupBy({
      by: ["productNameSnapshot"],
      where: { order: periodWhere },
      _sum: { quantity: true, lineTotalAmount: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    db.order.groupBy({
      by: ["city"],
      where: periodWhere,
      _count: { _all: true },
      _sum: { totalAmount: true },
      orderBy: { _count: { city: "desc" } },
      take: 8,
    }),
    db.order.findMany({
      where: periodWhere,
      select: {
        id: true,
        reference: true,
        customerName: true,
        status: true,
        totalAmount: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);
  const counts = Object.fromEntries(
    statusGroups.map((group) => [group.status, group._count._all]),
  ) as Record<string, number>;
  const total = ordered._count._all;
  const confirmedBase = total - (counts.PENDING ?? 0) - (counts.CANCELLED ?? 0);
  const shippedBase =
    (counts.SHIPPED ?? 0) + (counts.DELIVERED ?? 0) + (counts.RETURNED ?? 0);
  const deliveredBase = (counts.DELIVERED ?? 0) + (counts.RETURNED ?? 0);
  const dayMap = new Map<
    string,
    { date: string; orders: number; revenue: number; deliveredRevenue: number }
  >();
  for (const order of orders) {
    const date = new Intl.DateTimeFormat("fr-MA", {
      timeZone: "Africa/Casablanca",
      month: "2-digit",
      day: "2-digit",
    }).format(order.createdAt);
    const current = dayMap.get(date) ?? {
      date,
      orders: 0,
      revenue: 0,
      deliveredRevenue: 0,
    };
    current.orders += 1;
    current.revenue += order.totalAmount;
    if (order.status === "DELIVERED")
      current.deliveredRevenue += order.totalAmount;
    dayMap.set(date, current);
  }
  return {
    totalOrders: total,
    ordersToday,
    counts,
    orderedRevenue: ordered._sum.totalAmount ?? 0,
    deliveredRevenue: delivered._sum.totalAmount ?? 0,
    collectedRevenue: collected._sum.totalAmount ?? 0,
    estimatedProfit: profit._sum.estimatedProfitAmount ?? 0,
    averageOrderValue: Math.round(ordered._avg.totalAmount ?? 0),
    confirmationRate: total ? (confirmedBase / total) * 100 : 0,
    deliveryRate: shippedBase ? (deliveredBase / shippedBase) * 100 : 0,
    returnRate: deliveredBase
      ? ((counts.RETURNED ?? 0) / deliveredBase) * 100
      : 0,
    lowStock,
    topProducts,
    byCity,
    recentOrders,
    chart: [...dayMap.values()],
  };
}

export async function getDashboardSummary(now = new Date()) {
  return getDashboardData("all", now);
}
