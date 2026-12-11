"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Point = {
  date: string;
  orders: number;
  revenue: number;
  deliveredRevenue: number;
};

export function DashboardCharts({ data }: { data: Point[] }) {
  if (!data.length)
    return (
      <div className="text-muted-foreground flex h-72 items-center justify-center text-sm">
        Aucune donnée sur cette période.
      </div>
    );
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip
              formatter={(value) => `${(Number(value) / 100).toFixed(2)} MAD`}
            />
            <Line
              type="monotone"
              dataKey="revenue"
              name="CA commandé"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="deliveredRevenue"
              name="CA livré"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" fontSize={11} />
            <YAxis allowDecimals={false} fontSize={11} />
            <Tooltip />
            <Bar
              dataKey="orders"
              name="Commandes"
              fill="var(--primary)"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
