import { ROUTES } from "./data/routes";
import { STATE_PATHS } from "./data/state-paths";
import { API_URL } from "./helpers/env";
import { maskedRegions, waitForQuietDom } from "./helpers/prepare-page";
import { sessionFor } from "./helpers/role-context";
import { ROLES } from "./helpers/roles";
import { snapshotName } from "./helpers/snapshot-name";
import { expect, test } from "./helpers/test";

const FAILURE_QUIET_MS = 1500;

ROLES.forEach((role) => {
  test.describe(`${role} while the API is slow or down`, () => {
    test.use(sessionFor(role));

    ROUTES[role]
      .filter((path) => STATE_PATHS.has(path))
      .forEach((path) => {
        test(`${path} loading`, async ({ page }) => {
          await page.route(`${API_URL}/**`, () => undefined);
          await page.goto(path);
          await waitForQuietDom(page, FAILURE_QUIET_MS);
          await expect(page).toHaveScreenshot(snapshotName(role, path, "loading"), { mask: maskedRegions(page) });
        });

        test(`${path} failed`, async ({ page }) => {
          await page.route(`${API_URL}/**`, (route) => route.abort());
          await page.goto(path);
          await waitForQuietDom(page, FAILURE_QUIET_MS);
          await expect(page).toHaveScreenshot(snapshotName(role, path, "failed"), { mask: maskedRegions(page) });
        });
      });
  });
});
