import { describe, expect, it } from "vitest";

import { resolveEndStudy } from "./endStudyView";

describe("resolveEndStudy", () => {
  it("an ended study wins over a pending confirm and names who ended it", () => {
    expect(resolveEndStudy({ isEnded: true, endedBy: "Ada", confirming: true })).toEqual({
      kind: "ended",
      endedBy: "Ada",
    });
    expect(resolveEndStudy({ isEnded: true, confirming: false })).toEqual({ kind: "ended", endedBy: null });
  });
  it("an active study asks to confirm only after the first press", () => {
    expect(resolveEndStudy({ isEnded: false, confirming: false }).kind).toBe("active");
    expect(resolveEndStudy({ isEnded: false, confirming: true }).kind).toBe("confirming");
  });
});
