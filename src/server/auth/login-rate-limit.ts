import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { getPersistentAuthSecret } from "@/server/auth/persistent-secret";

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 5;

function hashIp(ipAddress: string) {
  const pepper = getPersistentAuthSecret();
  return createHash("sha256").update(`${pepper}:${ipAddress}`).digest("hex");
}

export async function isLoginRateLimited(email: string, ipAddress: string) {
  const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60_000);
  const failures = await db.loginAttempt.count({
    where: {
      email,
      ipHash: hashIp(ipAddress),
      success: false,
      createdAt: { gte: windowStart },
    },
  });
  return failures >= MAX_FAILURES;
}

export async function recordLoginAttempt(
  email: string,
  ipAddress: string,
  success: boolean,
) {
  await db.loginAttempt.create({
    data: { email, ipHash: hashIp(ipAddress), success },
  });
}
