import { expect, it } from "vitest";

import { versionListViewOf } from "./versionListView";

it("waits while loading, fails when nothing came back, else lists the versions", () => {
  expect(versionListViewOf(true, undefined)).toEqual({ kind: "loading" });
  expect(versionListViewOf(false, undefined)).toEqual({ kind: "failed" });
  const view = versionListViewOf(false, { approved: 1, versions: [] });
  expect(view).toEqual({ kind: "rows", rows: [] });
});
