import type { RoleName } from "@/generated/prisma/enums";

export const PERMISSIONS = {
  DASHBOARD_READ: "dashboard.read",
  ORDERS_READ: "orders.read",
  ORDERS_WRITE: "orders.write",
  PRODUCTS_READ: "products.read",
  PRODUCTS_WRITE: "products.write",
  INVENTORY_READ: "inventory.read",
  INVENTORY_WRITE: "inventory.write",
  CUSTOMERS_READ: "customers.read",
  COUPONS_MANAGE: "coupons.manage",
  SHIPPING_MANAGE: "shipping.manage",
  REVIEWS_MANAGE: "reviews.manage",
  ANALYTICS_READ: "analytics.read",
  STORE_MANAGE: "store.manage",
  USERS_MANAGE: "users.manage",
  SETTINGS_MANAGE: "settings.manage",
  AUDIT_READ: "audit.read",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const allPermissions = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<RoleName, readonly PermissionKey[]> = {
  SUPER_ADMIN: allPermissions,
  ADMIN: allPermissions.filter((key) => key !== PERMISSIONS.USERS_MANAGE),
  ORDER_MANAGER: [
    PERMISSIONS.DASHBOARD_READ,
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.ORDERS_WRITE,
    PERMISSIONS.CUSTOMERS_READ,
  ],
  INVENTORY_MANAGER: [
    PERMISSIONS.DASHBOARD_READ,
    PERMISSIONS.PRODUCTS_READ,
    PERMISSIONS.PRODUCTS_WRITE,
    PERMISSIONS.INVENTORY_READ,
    PERMISSIONS.INVENTORY_WRITE,
  ],
};

export function hasPermission(
  grantedPermissions: readonly string[],
  requiredPermission: PermissionKey,
) {
  return grantedPermissions.includes(requiredPermission);
}
