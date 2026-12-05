import { configDefaults, defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config";

// Built on the app's own Vite config, so a component under test is compiled by the same
// React Compiler the app ships with. A component test opts into a DOM with a
// `// @vitest-environment jsdom` comment.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
      exclude: [...configDefaults.exclude, "tests/visual/**"],
      environment: "node",
      setupFiles: ["./vitest.setup.ts"],
      // Node's own `localStorage` global replaces jsdom's with an undefined one when no
      // storage file is given; turning it off leaves jsdom's.
      execArgv: ["--no-experimental-webstorage"],
    },
  }),
);
