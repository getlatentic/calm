import { describe, expect, it } from "vitest";

import {
  attachable,
  changingLine,
  effectiveAttached,
  isAttached,
  requestOf,
  toggled,
  type Material,
} from "./attachments";

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slide deck",
  approvedVersion: 1,
  newestVersion: 3,
  status: "pending",
};
const note: Material = { ...deck, contentId: "AT-2", label: "Worked examples", approvedVersion: null, newestVersion: 1 };

describe("toggled", () => {
  it("adds a version and takes it off when it is chosen again", () => {
    const one = toggled([], { contentId: "AT-1", version: 3 });
    expect(one).toEqual([{ contentId: "AT-1", version: 3 }]);
    expect(toggled(one, { contentId: "AT-1", version: 3 })).toEqual([]);
  });

  it("holds one version of a material: a second replaces the first", () => {
    const first = toggled([], { contentId: "AT-1", version: 3 });
    const second = toggled(first, { contentId: "AT-1", version: 1 });
    expect(second).toEqual([{ contentId: "AT-1", version: 1 }]);
    expect(isAttached(second, { contentId: "AT-1", version: 3 })).toBe(false);
  });

  it("holds versions of several materials at once", () => {
    const both = toggled(toggled([], { contentId: "AT-1", version: 3 }), { contentId: "AT-2", version: 1 });
    expect(requestOf(both)).toEqual([
      { content_id: "AT-1", version: 3 },
      { content_id: "AT-2", version: 1 },
    ]);
  });
});

describe("effectiveAttached", () => {
  const open = { contentId: "AT-1", version: 4 };

  it("follows the open material until she picks something", () => {
    expect(effectiveAttached(null, open)).toEqual([open]);
    expect(effectiveAttached(null, null)).toEqual([]);
  });

  it("is what she picked, even nothing, whatever is open", () => {
    expect(effectiveAttached([], open)).toEqual([]);
    expect(effectiveAttached([{ contentId: "AT-2", version: 1 }], open)).toEqual([
      { contentId: "AT-2", version: 1 },
    ]);
  });
});

describe("attachable", () => {
  it("offers the newest and, when it differs, the approved version", () => {
    expect(attachable(deck)).toEqual([
      { version: 3, approved: false },
      { version: 1, approved: true },
    ]);
  });

  it("offers one version when the approved one is the newest or none is approved", () => {
    expect(attachable({ ...deck, newestVersion: 1 })).toEqual([{ version: 1, approved: true }]);
    expect(attachable(note)).toEqual([{ version: 1, approved: false }]);
  });
});

describe("changingLine", () => {
  it("says nothing when nothing is attached", () => {
    expect(changingLine([], [deck])).toBeNull();
  });

  it("names each material and its version", () => {
    const line = (attached: { contentId: string; version: number }[]) => changingLine(attached, [deck, note]);
    expect(line([{ contentId: "AT-1", version: 3 }])).toBe("Changing Slide deck v3");
    expect(
      line([
        { contentId: "AT-1", version: 3 },
        { contentId: "AT-2", version: 1 },
      ]),
    ).toBe("Changing Slide deck v3 and Worked examples v1");
  });
});
