import type { Locator, Page } from "@playwright/test";

const IDLE_TIMEOUT_MS = 8000;
const QUIET_MS = 1000;
const QUIET_LIMIT_MS = 10_000;

/** Regions whose text changes between runs and carries no layout. */
const MASKED_SELECTORS = ["time"] as const;

const POLL_MS = 100;

/** Resolves once the document has gone `quietMs` without a change, or at `limitMs`. */
export const waitForQuietDom = (page: Page, quietMs = QUIET_MS, limitMs = QUIET_LIMIT_MS): Promise<void> =>
  page.evaluate(
    ([quiet, limit, poll]) =>
      new Promise<void>((done) => {
        const start = performance.now();
        let lastChange = start;
        const observer = new MutationObserver(() => {
          lastChange = performance.now();
        });
        observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
        const check = setInterval(() => {
          const now = performance.now();
          if (now - lastChange < quiet && now - start < limit) {
            return;
          }
          clearInterval(check);
          observer.disconnect();
          done();
        }, poll);
      }),
    [quietMs, limitMs, POLL_MS],
  );

/**
 * Waits until the page has stopped changing: network quiet, fonts loaded, document still.
 * A page that holds a stream open never goes quiet, so the idle wait ends at its timeout and
 * the fonts and the still document decide.
 */
export async function preparePage(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: IDLE_TIMEOUT_MS }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  await waitForQuietDom(page);
}

export const maskedRegions = (page: Page): Locator[] => MASKED_SELECTORS.map((selector) => page.locator(selector));
