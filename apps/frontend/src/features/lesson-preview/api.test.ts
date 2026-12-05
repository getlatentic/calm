import { expect, it } from "vitest";

import { trackOf } from "./api";

it("puts further mathematics on its own track and the rest on the general one", () => {
  expect(trackOf("Mathematics (Further)")).toBe("Further");
  expect(trackOf("Mathematics (General)")).toBe("General");
  expect(trackOf("")).toBe("");
});
