import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  createAdminUserAction,
  updateAdminUserAction,
} from "@/features/admin/actions";
import { RoleName } from "@/generated/prisma/enums";
import { formatCasablancaDate } from "@/lib/utils";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function UsersPage() {
  await requirePermission(PERMISSIONS.USERS_MANAGE);
  const users = await db.user.findMany({
    include: { roles: { include: { role: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Sécurité</p>
        <h1 className="font-display text-3xl font-extrabold">
          Utilisateurs et rôles
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Créer un administrateur</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createAdminUserAction}
            className="grid gap-3 md:grid-cols-4"
          >
            <Input name="name" placeholder="Nom complet" required />
            <Input name="email" type="email" placeholder="E-mail" required />
            <Input
              name="password"
              type="password"
              minLength={12}
              placeholder="Mot de passe (12+)"
              required
            />
            <Select name="role" defaultValue="ORDER_MANAGER">
              {Object.values(RoleName).map((role) => (
                <option key={role}>{role}</option>
              ))}
            </Select>
            <Button className="md:col-span-4 md:w-fit">Créer le compte</Button>
          </form>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        <div className="divide-y">
          {users.map((user) => (
            <form
              key={user.id}
              action={updateAdminUserAction}
              className="grid items-center gap-3 p-5 md:grid-cols-[1fr_190px_120px_auto]"
            >
              <input type="hidden" name="userId" value={user.id} />
              <div>
                <p className="font-semibold">{user.name}</p>
                <p className="text-muted-foreground text-xs">
                  {user.email} · créé le {formatCasablancaDate(user.createdAt)}
                </p>
              </div>
              <Select
                name="role"
                defaultValue={user.roles[0]?.role.name ?? "ORDER_MANAGER"}
              >
                {Object.values(RoleName).map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </Select>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={user.isActive}
                />{" "}
                Actif
              </label>
              <div className="flex items-center gap-2">
                <Badge>{user.isActive ? "Actif" : "Suspendu"}</Badge>
                <Button variant="outline" size="sm">
                  Enregistrer
                </Button>
              </div>
            </form>
          ))}
        </div>
      </Card>
    </div>
  );
}
