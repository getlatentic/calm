import { describe, expect, it } from "vitest";

import type { NumberedVersion } from "./planVersions";

import { historyRowsOf, openedChange } from "./planHistoryRows";

const version = (number: number): NumberedVersion =>
  ({
    version_id: `v${number}`,
    plan_id: "p",
    number,
    status: "draft",
    source_type: "manual",
    created_at: `2026-01-0${number}T10:00:00Z`,
  }) as unknown as NumberedVersion;

const versions = [version(1), version(2), version(3)];

describe("historyRowsOf", () => {
  it("lists the newest first and marks the current one", () => {
    const rows = historyRowsOf(versions, "v2", null);
    expect(rows.map((row) => row.version.number)).toEqual([3, 2, 1]);
    expect(rows[1].title).toBe("Version 2 · current");
    expect(rows[0].facts).toBe("Written by hand · Draft · 2026-01-03");
  });

  it("lets every version but the first be compared", () => {
    const rows = historyRowsOf(versions, "v3", null);
    expect(rows.map((row) => row.canCompare)).toEqual([true, true, false]);
  });

  it("toggles the shown version", () => {
    const [newest] = historyRowsOf(versions, "v3", 3);
    expect(newest.buttonLabel).toBe("Hide changes");
    expect(newest.nextShown).toBeNull();
    const [closed] = historyRowsOf(versions, "v3", null);
    expect(closed.buttonLabel).toBe("What changed");
    expect(closed.nextShown).toBe(3);
  });
});

describe("openedChange", () => {
  it("pairs the open version with the one before it", () => {
    const change = openedChange(versions, 3);
    expect(change?.open.number).toBe(3);
    expect(change?.before.number).toBe(2);
  });

  it("is null when nothing is open or the first is open", () => {
    expect(openedChange(versions, null)).toBeNull();
    expect(openedChange(versions, 1)).toBeNull();
  });
});
