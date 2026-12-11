import { describe, expect, it } from "vitest";
import {
  hasPermission,
  PERMISSIONS,
  ROLE_PERMISSIONS,
} from "@/server/auth/permissions";

describe("role permissions", () => {
  it("grants every permission to the super administrator", () => {
    expect(ROLE_PERMISSIONS.SUPER_ADMIN).toEqual(
      expect.arrayContaining(Object.values(PERMISSIONS)),
    );
  });

  it("does not grant user management to an order manager", () => {
    expect(
      hasPermission(ROLE_PERMISSIONS.ORDER_MANAGER, PERMISSIONS.USERS_MANAGE),
    ).toBe(false);
    expect(
      hasPermission(ROLE_PERMISSIONS.ORDER_MANAGER, PERMISSIONS.ORDERS_WRITE),
    ).toBe(true);
  });
});
