import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/setup-env.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    // Integration wrappers share a database and mutate state; keep test-file
    // execution sequential to prevent cross-suite seed collisions.
    maxConcurrency: 1
  },
  // Integration tests share global process state (env + in-memory rate limit stores).
  // Running with a single fork prevents env-var races across wrapper files.
  pool: "forks",
  poolOptions: {
    forks: {
      singleFork: true
    }
  }
});