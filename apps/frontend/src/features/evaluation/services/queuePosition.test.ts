import { describe, expect, it } from "vitest";

import { introRevisionNoteLabel, railPositionLabel, revisionNoteLabel } from "./queuePosition";

describe("queuePosition", () => {
  it("labels a packet that has a place in the queue", () => {
    expect(revisionNoteLabel(2, 5)).toBe("Revision note 2 of 5");
    expect(railPositionLabel(2, 5)).toBe("2/5");
  });

  it("gives no label to a packet outside the queue", () => {
    expect(revisionNoteLabel(null, 5)).toBeNull();
    expect(railPositionLabel(null, 5)).toBeNull();
  });

  it("keeps position zero as a place", () => {
    expect(revisionNoteLabel(0, 3)).toBe("Revision note 0 of 3");
  });

  it("hides the intro label for an empty queue", () => {
    expect(introRevisionNoteLabel(1, 0)).toBeNull();
    expect(introRevisionNoteLabel(1, 4)).toBe("Revision note 1 of 4");
  });
});
