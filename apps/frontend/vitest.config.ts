import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // Mirror the app's `@` → src alias so tests can import components by the same
  // path the app uses.
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
