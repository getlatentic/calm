import { expect, it } from "vitest";

import { versionTag } from "./versionTag";

it("tells the approved version first, then the newest, and leaves the rest bare", () => {
  expect(versionTag(true, 3, 3)).toBe(" · approved");
  expect(versionTag(false, 3, 3)).toBe(" · newest");
  expect(versionTag(false, 2, 3)).toBe("");
});
