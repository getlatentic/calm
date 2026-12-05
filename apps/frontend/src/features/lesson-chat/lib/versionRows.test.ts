import { describe, expect, it } from "vitest";

import type { MaterialVersion } from "../api/versions";

import { versionRows } from "./versionRows";

const v = (number: number, based_on: null | number, left_out: number[] = []): MaterialVersion => ({
  number,
  based_on,
  created_at: null,
  created_by: null,
  chat_id: null,
  summary: null,
  left_out,
});

describe("versionRows", () => {
  it("lists newest first and calls what follows the approved version drafts", () => {
    const rows = versionRows({ approved: 1, versions: [v(1, null), v(2, 1, [3]), v(3, 1, [2])] });

    expect(rows.map((r) => [r.number, r.state])).toEqual([
      [3, "draft"],
      [2, "draft"],
      [1, "approved"],
    ]);
    expect(rows[0]).toMatchObject({ from: "From v1", leavesOut: "Leaves out v2" });
    expect(rows[2]).toMatchObject({ from: null, leavesOut: null });
  });

  it("makes the newest the only draft while none is approved", () => {
    const rows = versionRows({ approved: null, versions: [v(1, null), v(2, 1)] });
    expect(rows.map((r) => r.state)).toEqual(["draft", "earlier"]);
  });

  it("calls a version before the approved one earlier", () => {
    const rows = versionRows({ approved: 2, versions: [v(1, null), v(2, 1)] });
    expect(rows.map((r) => r.state)).toEqual(["approved", "earlier"]);
  });
});
