import { describe, expect, it } from "vitest";

import { notesNeedDetail } from "./notesNeed";

describe("notesNeedDetail", () => {
  it("counts the notes", () => {
    expect(notesNeedDetail(3, "")).toBe("3 to review");
  });

  it("names whose they are when it is one learner", () => {
    expect(notesNeedDetail(1, "Ada")).toBe("1 to review for Ada");
  });
});
