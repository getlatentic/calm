import { expect, it } from "vitest";

import type { Material } from "./attachments";

import { materialsPaneViewOf, nothingMadeText } from "./materialsPaneView";

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slides",
  approvedVersion: 1,
  newestVersion: 2,
  status: "pending",
};

it("waits while loading, even with a material open", () => {
  expect(materialsPaneViewOf([deck], true, { contentId: "AT-1", version: 1 })).toEqual({ kind: "loading" });
});

it("opens the material and version asked for", () => {
  expect(materialsPaneViewOf([deck], false, { contentId: "AT-1", version: 2 })).toEqual({
    kind: "detail",
    material: deck,
    version: 2,
  });
});

it("lists when nothing is open or the open material is gone", () => {
  expect(materialsPaneViewOf([deck], false, null)).toEqual({ kind: "list" });
  expect(materialsPaneViewOf([deck], false, { contentId: "AT-9", version: 1 })).toEqual({ kind: "list" });
});

it("explains an empty list by whether more can be made", () => {
  expect(nothingMadeText(true)).toBe("Nothing is made for this lesson yet.");
  expect(nothingMadeText(false)).toContain("once its plan is approved");
});
