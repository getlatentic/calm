import { ROUTES } from "./data/routes";
import { TOLERANCES } from "./data/tolerances";
import { maskedRegions, preparePage } from "./helpers/prepare-page";
import { fitViewportToContent } from "./helpers/fit-viewport";
import { sessionFor } from "./helpers/role-context";
import { ROLES } from "./helpers/roles";
import { snapshotName } from "./helpers/snapshot-name";
import { expect, test } from "./helpers/test";

ROLES.forEach((role) => {
  test.describe(role, () => {
    test.use(sessionFor(role));

    ROUTES[role].forEach((path) => {
      test(path, async ({ page }) => {
        await page.goto(path);
        await preparePage(page);
        await fitViewportToContent(page);
        await expect(page).toHaveScreenshot(snapshotName(role, path), {
          fullPage: true,
          mask: maskedRegions(page),
          maxDiffPixels: TOLERANCES[`${role} ${path}`],
        });
      });
    });
  });
});
