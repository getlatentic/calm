export const BASE_URL = process.env.VISUAL_BASE_URL ?? "http://localhost:3000";
export const API_URL = process.env.VISUAL_API_URL ?? "http://localhost:8010";
/** Unset runs Playwright's bundled Chromium, the browser that baselines and CI must share. */
export const BROWSER_CHANNEL = process.env.VISUAL_BROWSER_CHANNEL;
