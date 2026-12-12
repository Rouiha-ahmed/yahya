import { RoleName } from "@/generated/prisma/enums";
import type { AdminCredentials } from "@/server/env-schema";
import { PERMISSIONS, ROLE_PERMISSIONS } from "@/server/auth/permissions";

type ExistingUser = {
  id: string;
  isActive: boolean;
  roles: Array<{ role: { name: RoleName } }>;
};

type UserLookup = {
  where: { email: string };
  select: {
    id: true;
    isActive: true;
    roles: { select: { role: { select: { name: true } } } };
  };
};

type InitializationTransaction = {
  user: {
    findUnique(input: UserLookup): Promise<ExistingUser | null>;
    create(input: {
      data: {
        email: string;
        name: string;
        passwordHash: string;
        isActive: true;
        roles: { create: { roleId: string } };
      };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  permission: {
    upsert(input: {
      where: { key: string };
      update: Record<string, never>;
      create: { key: string; description: string };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  role: {
    upsert(input: {
      where: { name: RoleName };
      update: Record<string, never>;
      create: { name: RoleName; description: string };
      select: { id: true };
    }): Promise<{ id: string }>;
  };
  rolePermission: {
    createMany(input: {
      data: Array<{ roleId: string; permissionId: string }>;
      skipDuplicates: true;
    }): Promise<{ count: number }>;
  };
};

export type AdministratorInitializationClient = {
  user: { findUnique(input: UserLookup): Promise<ExistingUser | null> };
  $transaction<T>(
    operation: (transaction: InitializationTransaction) => Promise<T>,
    options: {
      isolationLevel: "Serializable";
      maxWait: number;
      timeout: number;
    },
  ): Promise<T>;
};

export class AdministratorInitializationError extends Error {}

export class ExistingNonAdministratorError extends AdministratorInitializationError {
  constructor() {
    super(
      "A user account already uses SEED_ADMIN_EMAIL and was not promoted. Choose a different administrator email or resolve the account deliberately.",
    );
    this.name = "ExistingNonAdministratorError";
  }
}

export class AdministratorStateChangedError extends AdministratorInitializationError {
  constructor() {
    super(
      "The administrator account changed during initialization. Run the command again.",
    );
    this.name = "AdministratorStateChangedError";
  }
}

export type AdministratorInitializationResult =
  | { status: "created"; userId: string }
  | { status: "already-exists"; isActive: boolean };

const userLookup = (email: string): UserLookup => ({
  where: { email },
  select: {
    id: true,
    isActive: true,
    roles: { select: { role: { select: { name: true } } } },
  },
});

function isSuperAdministrator(user: ExistingUser) {
  return user.roles.some(({ role }) => role.name === RoleName.SUPER_ADMIN);
}

function assertExistingUserIsAdministrator(user: ExistingUser | null) {
  if (user && !isSuperAdministrator(user)) {
    throw new ExistingNonAdministratorError();
  }
}

async function initializeAuthorization(transaction: InitializationTransaction) {
  const permissionIds = new Map<string, string>();
  for (const key of Object.values(PERMISSIONS)) {
    const permission = await transaction.permission.upsert({
      where: { key },
      update: {},
      create: { key, description: `Permission ${key}` },
      select: { id: true },
    });
    permissionIds.set(key, permission.id);
  }

  const roleIds = new Map<RoleName, string>();
  for (const name of Object.values(RoleName)) {
    const role = await transaction.role.upsert({
      where: { name },
      update: {},
      create: { name, description: name.replaceAll("_", " ") },
      select: { id: true },
    });
    roleIds.set(name, role.id);
    await transaction.rolePermission.createMany({
      data: ROLE_PERMISSIONS[name].map((key) => ({
        roleId: role.id,
        permissionId: permissionIds.get(key)!,
      })),
      skipDuplicates: true,
    });
  }

  return roleIds;
}

export async function initializeProductionAdministrator(
  client: AdministratorInitializationClient,
  credentials: AdminCredentials,
  hashPassword: (password: string) => Promise<string>,
): Promise<AdministratorInitializationResult> {
  const initialUser = await client.user.findUnique(
    userLookup(credentials.SEED_ADMIN_EMAIL),
  );
  assertExistingUserIsAdministrator(initialUser);

  const passwordHash = initialUser
    ? null
    : await hashPassword(credentials.SEED_ADMIN_PASSWORD);

  return client.$transaction(
    async (transaction) => {
      const existingUser = await transaction.user.findUnique(
        userLookup(credentials.SEED_ADMIN_EMAIL),
      );
      assertExistingUserIsAdministrator(existingUser);

      const roleIds = await initializeAuthorization(transaction);
      if (existingUser) {
        return {
          status: "already-exists",
          isActive: existingUser.isActive,
        };
      }
      if (!passwordHash) throw new AdministratorStateChangedError();

      const superAdminRoleId = roleIds.get(RoleName.SUPER_ADMIN);
      if (!superAdminRoleId) {
        throw new Error("SUPER_ADMIN role initialization failed.");
      }

      const user = await transaction.user.create({
        data: {
          email: credentials.SEED_ADMIN_EMAIL,
          name: credentials.SEED_ADMIN_NAME,
          passwordHash,
          isActive: true,
          roles: { create: { roleId: superAdminRoleId } },
        },
        select: { id: true },
      });
      return { status: "created", userId: user.id };
    },
    { isolationLevel: "Serializable", maxWait: 10_000, timeout: 20_000 },
  );
}
