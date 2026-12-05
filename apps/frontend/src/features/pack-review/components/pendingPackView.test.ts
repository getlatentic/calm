import { describe, expect, it } from "vitest";

import type { PackArtefact } from "../types";

import { resolvePendingPackView } from "./pendingPackView";

const pack = { artefact_id: "a1" } as PackArtefact;

describe("resolvePendingPackView", () => {
  it("shows loading before anything else", () => {
    expect(resolvePendingPackView([pack], true, "waiting")).toEqual({ kind: "loading" });
  });

  it("lists the packs when there are some", () => {
    expect(resolvePendingPackView([pack], false, "approved")).toEqual({ kind: "packs", packs: [pack] });
  });

  it("names which list is empty", () => {
    expect(resolvePendingPackView([], false, "approved")).toEqual({ kind: "nothingApproved" });
    expect(resolvePendingPackView([], false, "waiting")).toEqual({ kind: "nothingWaiting" });
  });
});
