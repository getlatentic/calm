import { defineConfig } from "@playwright/test";

import { BASE_URL, BROWSER_CHANNEL } from "./tests/visual/helpers/env";
import { VIEWPORTS } from "./tests/visual/helpers/viewports";

/**
 * Changed pixels allowed per screenshot. Two captures of one build differ by at most
 * NOISE_FLOOR_PIXELS; see the visual regression section of README.md for how it was measured.
 */
const NOISE_FLOOR_PIXELS = 0;

const browser = {
  channel: BROWSER_CHANNEL,
  launchOptions: { args: ["--disable-gpu", "--font-render-hinting=none", "--force-color-profile=srgb"] },
};

const viewportProject = (name: keyof typeof VIEWPORTS, testIgnore?: RegExp) => ({
  name,
  testMatch: /\.spec\.ts$/,
  testIgnore,
  dependencies: ["setup"],
  use: { ...browser, viewport: VIEWPORTS[name] },
});

export default defineConfig({
  testDir: "tests/visual",
  outputDir: "playwright-visual-results",
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  updateSnapshots: "none",
  timeout: 90_000,
  reporter: [["list"], ["html", { outputFolder: "playwright-visual-report", open: "never" }]],
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
      maxDiffPixels: NOISE_FLOOR_PIXELS,
    },
  },
  use: {
    baseURL: BASE_URL,
    locale: "en-US",
    timezoneId: "UTC",
    colorScheme: "light",
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/, use: browser },
    viewportProject("desktop"),
    viewportProject("mobile", /-desktop\.spec\.ts$/),
  ],
});
