import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";

const secretPath = join(process.cwd(), ".secrets", "auth-secret");
let cachedSecret: string | undefined;

function readSecret() {
  const secret = readFileSync(secretPath, "utf8").trim();
  if (secret.length < 32) {
    throw new Error(
      `Authentication secret at ${secretPath} must contain at least 32 characters.`,
    );
  }
  return secret;
}

export function getPersistentAuthSecret() {
  if (cachedSecret) return cachedSecret;

  const configuredSecret = process.env.NEXTAUTH_SECRET?.trim();
  if (configuredSecret) {
    if (configuredSecret.length < 32) {
      throw new Error("NEXTAUTH_SECRET must contain at least 32 characters.");
    }
    cachedSecret = configuredSecret;
    return cachedSecret;
  }

  try {
    cachedSecret = readSecret();
    return cachedSecret;
  } catch (error) {
    const missing =
      error instanceof Error && "code" in error && error.code === "ENOENT";
    if (!missing) throw error;
  }

  mkdirSync(dirname(secretPath), { recursive: true, mode: 0o700 });
  const generatedSecret = randomBytes(48).toString("base64url");
  try {
    const descriptor = openSync(secretPath, "wx", 0o600);
    try {
      writeFileSync(descriptor, `${generatedSecret}\n`, "utf8");
    } finally {
      closeSync(descriptor);
    }
  } catch (error) {
    const raced =
      error instanceof Error && "code" in error && error.code === "EEXIST";
    if (!raced) {
      throw new Error(
        `Unable to persist the authentication secret at ${secretPath}. Mount a writable persistent .secrets directory.`,
        { cause: error },
      );
    }
  }

  cachedSecret = readSecret();
  return cachedSecret;
}
