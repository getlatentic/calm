import type { Interaction } from "../data/interactions";

import { fitViewportToContent } from "./fit-viewport";
import { maskedRegions, preparePage } from "./prepare-page";
import { sessionFor } from "./role-context";
import { runSteps } from "./run-steps";
import { snapshotName } from "./snapshot-name";
import { expect, test } from "./test";

export function defineInteractionTests(interactions: readonly Interaction[]): void {
  interactions.forEach(({ name, role, path, steps }) => {
    test.describe(`${role} ${name}`, () => {
      test.use(sessionFor(role));

      test(path, async ({ page }) => {
        await page.goto(path);
        await preparePage(page);
        await runSteps(page, steps, async (state, fit) => {
          if (fit) {
            await fitViewportToContent(page);
          }
          await expect(page).toHaveScreenshot(snapshotName(role, path, `${name}-${state}`), {
            mask: maskedRegions(page),
          });
        });
      });
    });
  });
}
