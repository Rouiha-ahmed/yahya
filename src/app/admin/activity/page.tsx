import { formatCasablancaDate } from "@/lib/utils";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function ActivityPage() {
  await requirePermission(PERMISSIONS.AUDIT_READ);
  const logs = await db.auditLog.findMany({
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Sécurité</p>
        <h1 className="font-display text-3xl font-extrabold">
          Journal d’activité
        </h1>
      </div>
      <div className="bg-card overflow-hidden rounded-2xl border">
        {logs.length ? (
          <div className="divide-y">
            {logs.map((log) => (
              <div
                key={log.id}
                className="grid gap-2 p-5 md:grid-cols-[220px_1fr_auto]"
              >
                <div>
                  <p className="font-medium">{log.actor?.name ?? "Système"}</p>
                  <p className="text-muted-foreground text-xs">
                    {log.actor?.email}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-sm">{log.action}</p>
                  <p className="text-muted-foreground text-xs">
                    {log.resourceType}
                    {log.resourceId ? ` · ${log.resourceId}` : ""}
                  </p>
                </div>
                <time className="text-muted-foreground text-xs">
                  {formatCasablancaDate(log.createdAt)}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground p-12 text-center text-sm">
            Aucune activité enregistrée.
          </p>
        )}
      </div>
    </div>
  );
}
