import "dotenv/config";

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
process.env.DATABASE_URL =
  testDatabaseUrl ?? "postgresql://test:test@127.0.0.1:1/test";
