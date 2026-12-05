import type { Page } from "@playwright/test";

const MAX_HEIGHT = 6000;
const PASSES = 2;

const nextFrames = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => done());
        });
      }),
  );

/** The tallest of the page and any inner scroll area, measured from the top of the document. */
const contentHeight = (page: Page): Promise<number> =>
  page.evaluate(() => {
    let tallest = document.documentElement.scrollHeight;
    document.querySelectorAll("*").forEach((element) => {
      const { overflowY } = getComputedStyle(element);
      if ((overflowY !== "auto" && overflowY !== "scroll") || element.scrollHeight <= element.clientHeight + 1) {
        return;
      }
      const box = element.getBoundingClientRect();
      const below = Math.max(0, window.innerHeight - box.bottom);
      tallest = Math.max(tallest, element.scrollHeight + box.top + below);
    });
    return Math.ceil(tallest);
  });

/**
 * Grows the viewport to the content, because app screens scroll inside a fixed-height shell and
 * a full-page capture would otherwise cut them at the window edge. Two passes, because a taller
 * window can change what the page lays out.
 */
export async function fitViewportToContent(page: Page): Promise<void> {
  const base = page.viewportSize();
  if (!base) {
    throw new Error("fitViewportToContent needs a page with a viewport");
  }
  const pass = async (remaining: number): Promise<void> => {
    if (remaining === 0) {
      return;
    }
    const height = Math.min(Math.max(await contentHeight(page), base.height), MAX_HEIGHT);
    await page.setViewportSize({ width: base.width, height });
    await nextFrames(page);
    await pass(remaining - 1);
  };
  await pass(PASSES);
}
