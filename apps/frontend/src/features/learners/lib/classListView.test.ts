import { describe, expect, it } from "vitest";

import { classLede, classStanding, classTableMessages } from "./classListView";

describe("classStanding", () => {
  it("is unknown until the class size arrives", () => {
    expect(classStanding(undefined)).toBe("unknown");
  });

  it("tells an empty class from one with learners", () => {
    expect(classStanding(0)).toBe("empty");
    expect(classStanding(1)).toBe("filled");
  });
});

describe("classLede", () => {
  it("counts the learners, in the singular for one", () => {
    expect(classLede(1)).toMatch(/^1 learner, those who need the most help first/);
    expect(classLede(12)).toMatch(/^12 learners, /);
  });

  it("says the class is empty, and says nothing while unknown", () => {
    expect(classLede(0)).toBe("No learners yet");
    expect(classLede(undefined)).toBeUndefined();
  });
});

describe("classTableMessages", () => {
  it("names a search that found nobody, trimmed", () => {
    expect(classTableMessages(" zed ").empty).toBe("No learner’s name holds “zed”.");
  });

  it("says no learners here when nothing was searched", () => {
    expect(classTableMessages("   ").empty).toBe("No learners here.");
    expect(classTableMessages("").error).toBe("The learners did not load. Refresh to try again.");
  });
});
