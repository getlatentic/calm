import { defineConfig } from "vitest/config";

// Component tests opt into jsdom with `// @vitest-environment jsdom`, as the app's do.
export default defineConfig({
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node", setupFiles: ["./vitest.setup.ts"] },
});
