import { expect, it } from "vitest";

import type { Material } from "./attachments";

import { materialsPaneViewOf } from "./materialsPaneView";

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slides",
  approvedVersion: 1,
  newestVersion: 2,
  status: "pending",
};

it("waits while loading the material opened", () => {
  expect(materialsPaneViewOf([deck], true, { contentId: "AT-1", version: 1 })).toEqual({ kind: "loading" });
});

it("opens the material and version asked for", () => {
  expect(materialsPaneViewOf([deck], false, { contentId: "AT-1", version: 2 })).toEqual({
    kind: "detail",
    material: deck,
    version: 2,
  });
});

it("shows the board when nothing is open or the open material is gone", () => {
  expect(materialsPaneViewOf([deck], true, null)).toEqual({ kind: "board" });
  expect(materialsPaneViewOf([deck], false, { contentId: "AT-9", version: 1 })).toEqual({ kind: "board" });
});
