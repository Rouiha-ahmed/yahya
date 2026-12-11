import Link from "next/link";
import { Button } from "@/components/ui/button";
import { markNotificationsReadAction } from "@/features/admin/actions";
import { formatCasablancaDate } from "@/lib/utils";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function NotificationsPage() {
  const actor = await requirePermission(PERMISSIONS.DASHBOARD_READ);
  const notifications = await db.notification.findMany({
    where: { OR: [{ userId: actor.id }, { userId: null }] },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">Administration</p>
          <h1 className="font-display text-3xl font-extrabold">
            Notifications
          </h1>
        </div>
        <form action={markNotificationsReadAction}>
          <Button variant="outline">Tout marquer comme lu</Button>
        </form>
      </div>
      <div className="bg-card overflow-hidden rounded-2xl border">
        {notifications.length ? (
          <div className="divide-y">
            {notifications.map((notification) => {
              const content = (
                <>
                  <p className="font-semibold">{notification.title}</p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {notification.message}
                  </p>
                  <p className="text-muted-foreground mt-2 text-xs">
                    {formatCasablancaDate(notification.createdAt)}
                    {notification.readAt ? " · Lu" : " · Nouveau"}
                  </p>
                </>
              );
              return notification.linkUrl ? (
                <Link
                  key={notification.id}
                  href={notification.linkUrl}
                  className={`hover:bg-muted/40 block p-5 ${notification.readAt ? "" : "bg-primary/5"}`}
                >
                  {content}
                </Link>
              ) : (
                <div
                  key={notification.id}
                  className={`p-5 ${notification.readAt ? "" : "bg-primary/5"}`}
                >
                  {content}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-muted-foreground p-12 text-center text-sm">
            Aucune notification.
          </p>
        )}
      </div>
    </div>
  );
}
