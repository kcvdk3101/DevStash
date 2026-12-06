import "dotenv/config";
import os from "node:os";
import { defineConfig } from "vitest/config";

const defaultUser = encodeURIComponent(os.userInfo().username);
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ||
  `postgresql://${defaultUser}@localhost:5432/devstash_test`;

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      JWT_SECRET: "test-secret",
    },
  },
});
