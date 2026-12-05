import { describe, expect, it } from "vitest";

import { removeAt, replaceAt } from "./listEdit";

describe("replaceAt", () => {
  it("swaps only the item at the index", () => {
    expect(replaceAt(["a", "b", "c"], 1, "x")).toEqual(["a", "x", "c"]);
  });
});

describe("removeAt", () => {
  it("drops only the item at the index", () => {
    expect(removeAt(["a", "b", "c"], 1)).toEqual(["a", "c"]);
  });
});
