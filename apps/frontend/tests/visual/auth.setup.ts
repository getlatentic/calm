import { expect, test as setup } from "@playwright/test";

import { ACCOUNTS, authFile, signedInRoles } from "./helpers/roles";

const CODE_KEY = "access_code";

signedInRoles.forEach((role) => {
  setup(`sign in as ${role}`, async ({ page }) => {
    const { code, home } = ACCOUNTS[role];
    await page.goto("/sign-in");
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [CODE_KEY, code]);
    await page.goto(home);
    await expect(page).toHaveURL(new RegExp(`^[^?#]*${home}`));
    await page.context().storageState({ path: authFile(role) });
  });
});
