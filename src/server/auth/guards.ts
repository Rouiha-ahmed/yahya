import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/server/auth/auth-options";
import { db } from "@/server/db";
import { hasPermission, type PermissionKey } from "@/server/auth/permissions";

export async function getCurrentAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  return db.user.findFirst({
    where: {
      id: session.user.id,
      isActive: true,
      roles: { some: {} },
    },
    select: {
      id: true,
      name: true,
      email: true,
      roles: {
        select: {
          role: {
            select: {
              name: true,
              permissions: {
                select: { permission: { select: { key: true } } },
              },
            },
          },
        },
      },
    },
  });
}

export async function requireAdmin() {
  const user = await getCurrentAdmin();
  if (!user) redirect("/login");
  return user;
}

export async function requirePermission(requiredPermission: PermissionKey) {
  const user = await requireAdmin();
  const granted = user.roles.flatMap(({ role }) =>
    role.permissions.map(({ permission }) => permission.key),
  );
  if (!hasPermission(granted, requiredPermission)) redirect("/admin/forbidden");
  return user;
}
