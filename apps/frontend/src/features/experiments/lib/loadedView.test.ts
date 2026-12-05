import { expect, it } from "vitest";

import { resolveLoaded } from "./loadedView";

it("waits while loading, even when earlier data is held", () => {
  expect(resolveLoaded(true, undefined)).toEqual({ kind: "loading" });
  expect(resolveLoaded(true, { n: 1 })).toEqual({ kind: "loading" });
});

it("is missing when nothing arrived", () => {
  expect(resolveLoaded(false, undefined)).toEqual({ kind: "missing" });
});

it("carries the data once it is there", () => {
  expect(resolveLoaded(false, { n: 1 })).toEqual({ kind: "ready", data: { n: 1 } });
});
