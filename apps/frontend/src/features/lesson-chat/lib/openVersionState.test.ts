import { describe, expect, it } from "vitest";

import type { MaterialVersion } from "../api/versions";

import { openVersionState } from "./openVersionState";

const v = (number: number): MaterialVersion => ({
  number,
  based_on: null,
  created_at: null,
  created_by: null,
  chat_id: null,
  summary: null,
  left_out: [],
});

describe("openVersionState", () => {
  const versions = { approved: 1, versions: [v(1), v(2)] };

  it("is approved for the approved version, which cannot be approved again", () => {
    expect(openVersionState(versions, 1, 2)).toEqual({ isApproved: true, canApprove: false, count: 2 });
  });

  it("can approve a draft version", () => {
    expect(openVersionState(versions, 2, 2)).toEqual({ isApproved: false, canApprove: true, count: 2 });
  });

  it("counts the newest version until the versions are read", () => {
    expect(openVersionState(undefined, 3, 3)).toEqual({ isApproved: false, canApprove: false, count: 3 });
  });
});
