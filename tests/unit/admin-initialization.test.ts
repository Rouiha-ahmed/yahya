import { describe, expect, it, vi } from "vitest";
import { RoleName } from "@/generated/prisma/enums";
import {
  ExistingNonAdministratorError,
  initializeProductionAdministrator,
  type AdministratorInitializationClient,
} from "@/server/admin/administrator-initialization";
import type { AdminCredentials } from "@/server/env-schema";

type StoredUser = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isActive: boolean;
  roleNames: RoleName[];
};

const credentials: AdminCredentials = {
  SEED_ADMIN_EMAIL: "admin@example.ma",
  SEED_ADMIN_PASSWORD: "Strong-production-password-42!",
  SEED_ADMIN_NAME: "Production Administrator",
};

function createFakeClient(initialUser?: StoredUser) {
  let user = initialUser;
  const permissionIds = new Map<string, string>();
  const roleIds = new Map<RoleName, string>();
  const roleNamesById = new Map<string, RoleName>();
  const rolePermissionPairs: Array<{
    roleId: string;
    permissionId: string;
  }> = [];
  let createCount = 0;

  const findUser = async (input: { where: { email: string } }) => {
    if (!user || user.email !== input.where.email) return null;
    return {
      id: user.id,
      isActive: user.isActive,
      roles: user.roleNames.map((name) => ({ role: { name } })),
    };
  };

  const transaction = {
    user: {
      findUnique: findUser,
      create: async (input: {
        data: {
          email: string;
          name: string;
          passwordHash: string;
          isActive: true;
          roles: { create: { roleId: string } };
        };
      }) => {
        createCount += 1;
        const roleName = roleNamesById.get(input.data.roles.create.roleId);
        if (!roleName) throw new Error("Unknown role in fake client");
        user = {
          id: "created-user-id",
          email: input.data.email,
          name: input.data.name,
          passwordHash: input.data.passwordHash,
          isActive: input.data.isActive,
          roleNames: [roleName],
        };
        return { id: user.id };
      },
    },
    permission: {
      upsert: async (input: { where: { key: string } }) => {
        const id =
          permissionIds.get(input.where.key) ??
          `permission-${permissionIds.size}`;
        permissionIds.set(input.where.key, id);
        return { id };
      },
    },
    role: {
      upsert: async (input: { where: { name: RoleName } }) => {
        const id = roleIds.get(input.where.name) ?? `role-${roleIds.size}`;
        roleIds.set(input.where.name, id);
        roleNamesById.set(id, input.where.name);
        return { id };
      },
    },
    rolePermission: {
      createMany: async (input: {
        data: Array<{ roleId: string; permissionId: string }>;
      }) => {
        for (const pair of input.data) {
          if (
            !rolePermissionPairs.some(
              (existing) =>
                existing.roleId === pair.roleId &&
                existing.permissionId === pair.permissionId,
            )
          ) {
            rolePermissionPairs.push(pair);
          }
        }
        return { count: input.data.length };
      },
    },
  };

  const client = {
    user: { findUnique: findUser },
    $transaction: async (
      operation: (value: typeof transaction) => Promise<unknown>,
    ) => operation(transaction),
  } as unknown as AdministratorInitializationClient;

  return {
    client,
    state: {
      get user() {
        return user;
      },
      get createCount() {
        return createCount;
      },
      permissionIds,
      roleIds,
      rolePermissionPairs,
    },
  };
}

describe("production administrator initialization", () => {
  it("creates one active SUPER_ADMIN with a hashed password", async () => {
    const fake = createFakeClient();
    const hasher = vi.fn().mockResolvedValue("stored-password-hash");

    const result = await initializeProductionAdministrator(
      fake.client,
      credentials,
      hasher,
    );

    expect(result).toEqual({ status: "created", userId: "created-user-id" });
    expect(hasher).toHaveBeenCalledOnce();
    expect(hasher).toHaveBeenCalledWith(credentials.SEED_ADMIN_PASSWORD);
    expect(fake.state.user).toMatchObject({
      email: "admin@example.ma",
      name: "Production Administrator",
      passwordHash: "stored-password-hash",
      isActive: true,
      roleNames: [RoleName.SUPER_ADMIN],
    });
    expect(fake.state.permissionIds.size).toBeGreaterThan(0);
    expect(fake.state.roleIds.size).toBe(Object.values(RoleName).length);
  });

  it("does not duplicate or reset an existing SUPER_ADMIN", async () => {
    const existing = {
      id: "existing-user-id",
      email: credentials.SEED_ADMIN_EMAIL,
      name: "Existing Administrator",
      passwordHash: "existing-password-hash",
      isActive: true,
      roleNames: [RoleName.SUPER_ADMIN],
    };
    const fake = createFakeClient(existing);
    const hasher = vi.fn().mockResolvedValue("replacement-hash");

    const result = await initializeProductionAdministrator(
      fake.client,
      credentials,
      hasher,
    );

    expect(result).toEqual({ status: "already-exists", isActive: true });
    expect(hasher).not.toHaveBeenCalled();
    expect(fake.state.createCount).toBe(0);
    expect(fake.state.user).toBe(existing);
    expect(fake.state.user?.passwordHash).toBe("existing-password-hash");
  });

  it("refuses to promote an existing non-administrator account", async () => {
    const existing = {
      id: "existing-customer-user-id",
      email: credentials.SEED_ADMIN_EMAIL,
      name: "Existing User",
      passwordHash: "existing-password-hash",
      isActive: true,
      roleNames: [],
    };
    const fake = createFakeClient(existing);
    const hasher = vi.fn().mockResolvedValue("replacement-hash");

    await expect(
      initializeProductionAdministrator(fake.client, credentials, hasher),
    ).rejects.toBeInstanceOf(ExistingNonAdministratorError);
    expect(hasher).not.toHaveBeenCalled();
    expect(fake.state.createCount).toBe(0);
    expect(fake.state.user).toBe(existing);
  });
});
