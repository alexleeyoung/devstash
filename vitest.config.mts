import { defineConfig } from "vitest/config";

// Unit tests for server actions and utilities only, so no jsdom or React plugin.
export default defineConfig({
  resolve: {
    // Reads the `@/*` alias from tsconfig.json.
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Don't let a test pick up real credentials from the shell.
    env: {
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      RESEND_API_KEY: "",
    },
    // next-auth imports "next/server" without an extension, which only resolves when Vite bundles it.
    server: { deps: { inline: ["next-auth"] } },
    // Reset calls and per-test implementations (e.g. mockRejectedValue) between tests.
    mockReset: true,
    restoreMocks: true,
    unstubEnvs: true,
  },
});
