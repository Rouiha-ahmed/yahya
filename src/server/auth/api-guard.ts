import { getCurrentAdmin } from "@/server/auth/guards";
import { hasPermission, type PermissionKey } from "@/server/auth/permissions";

export async function authorizeApi(permission: PermissionKey) {
  const user = await getCurrentAdmin();
  if (!user) return null;
  const granted = user.roles.flatMap(({ role }) =>
    role.permissions.map(({ permission: item }) => item.key),
  );
  return hasPermission(granted, permission) ? user : null;
}
