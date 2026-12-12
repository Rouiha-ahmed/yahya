import type { NextAuthOptions, User } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { loginSchema } from "@/validators/auth";
import { db } from "@/server/db";
import { verifyPassword } from "@/server/auth/password";
import {
  isLoginRateLimited,
  recordLoginAttempt,
} from "@/server/auth/login-rate-limit";
import { getPersistentAuthSecret } from "@/server/auth/persistent-secret";

// Auth.js v4 otherwise falls back to a configured canonical URL. The app is
// deployed behind a trusted proxy, so derive the origin from each request.
process.env.AUTH_TRUST_HOST = "true";

type AuthorizedUser = User & {
  roles: string[];
  permissions: string[];
};

function requestIp(request: {
  headers?: Record<string, string | string[] | undefined>;
}) {
  const forwarded = request.headers?.["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return value?.split(",")[0]?.trim() || "unknown";
}

export const authOptions: NextAuthOptions = {
  secret: getPersistentAuthSecret(),
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  useSecureCookies: process.env.NODE_ENV === "production",
  pages: { signIn: "/login", error: "/login" },
  providers: [
    CredentialsProvider({
      name: "Identifiants",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(rawCredentials, request) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const ip = requestIp(request);
        const { email, password } = parsed.data;
        if (await isLoginRateLimited(email, ip)) return null;

        const user = await db.user.findUnique({
          where: { email },
          include: {
            roles: {
              include: {
                role: {
                  include: { permissions: { include: { permission: true } } },
                },
              },
            },
          },
        });

        const passwordMatches = user?.passwordHash
          ? await verifyPassword(password, user.passwordHash)
          : false;
        const valid = Boolean(
          user?.isActive && user.roles.length > 0 && passwordMatches,
        );
        await recordLoginAttempt(email, ip, valid);
        if (!valid || !user) return null;

        await db.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
        const roles = user.roles.map(({ role }) => role.name);
        const permissions = [
          ...new Set(
            user.roles.flatMap(({ role }) =>
              role.permissions.map(({ permission }) => permission.key),
            ),
          ),
        ];

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          roles,
          permissions,
        } as AuthorizedUser;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const authorizedUser = user as AuthorizedUser;
        token.userId = user.id;
        token.roles = authorizedUser.roles;
        token.permissions = authorizedUser.permissions;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId;
        session.user.roles = token.roles ?? [];
        session.user.permissions = token.permissions ?? [];
      }
      return session;
    },
  },
};
