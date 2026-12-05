import { describe, expect, it } from "vitest";

import { emptyProfile, type LearnerProfile } from "./profile";
import { suggest } from "./suggestions";

const profile = (over: Partial<LearnerProfile>): LearnerProfile => ({ ...emptyProfile(), ...over });
const ids = (p: LearnerProfile) => suggest(p).map((s) => s.id);

describe("suggestions", () => {
  it("offers nothing without history", () => {
    expect(suggest(emptyProfile())).toEqual([]);
  });

  it("suggests the support that helped most, once it was tried enough, with the counts", () => {
    const [s] = suggest(
      profile({ supports: { practice: { tried: 4, helped: 3.5 }, reread_section: { tried: 3, helped: 1 } } }),
    );
    expect(s?.id).toBe("prefer_support");
    expect(s?.change).toEqual({ preferences: { preferredSupport: "practice" } });
    expect(s?.detail).toContain("3.5 of the 4 times");
    expect(ids(profile({ supports: { practice: { tried: 2, helped: 2 } } }))).toEqual([]);
    expect(
      ids(
        profile({
          supports: { practice: { tried: 4, helped: 4 } },
          preferences: { preferredSupport: "practice", breakAfterMs: null, sensitivity: 0 },
        }),
      ),
    ).toEqual([]);
  });

  it("suggests a break a minute before the typical first drift, from at least two sessions", () => {
    expect(ids(profile({ driftOnsetsMs: [400_000] }))).toEqual([]);
    const [s] = suggest(profile({ driftOnsetsMs: [400_000, 500_000, 460_000] }));
    expect(s?.id).toBe("break_reminder");
    expect(s?.change).toEqual({ preferences: { breakAfterMs: 390_000 } });
    expect(s?.detail).toContain("minute 7.7");
    expect(
      ids(
        profile({
          driftOnsetsMs: [400_000, 500_000],
          preferences: { preferredSupport: null, breakAfterMs: 300_000, sensitivity: 0 },
        }),
      ),
    ).toEqual([]);
  });

  it("never suggests a break sooner than two minutes in", () => {
    const [s] = suggest(profile({ driftOnsetsMs: [30_000, 45_000] }));
    expect(s?.change).toEqual({ preferences: { breakAfterMs: 120_000 } });
  });

  it("suggests fewer check-ins when few matched, and more when the learner caught drift unprompted", () => {
    const less = suggest(profile({ checkins: { shown: 5, confirmed: 1 } }))[0];
    expect(less?.id).toBe("ask_less");
    expect(less?.change.preferences.sensitivity).toBeCloseTo(-0.7);
    expect(ids(profile({ checkins: { shown: 5, confirmed: 3 } }))).toEqual([]);
    const more = suggest(profile({ selfCaught: 4, checkins: { shown: 1, confirmed: 1 } }))[0];
    expect(more?.id).toBe("ask_more");
    expect(more?.change.preferences.sensitivity).toBeCloseTo(0.7);
  });

  it("can stack, one check-in suggestion at most", () => {
    const p = profile({
      supports: { practice: { tried: 4, helped: 4 } },
      driftOnsetsMs: [400_000, 450_000],
      checkins: { shown: 5, confirmed: 0 },
      selfCaught: 9,
    });
    expect(ids(p)).toEqual(["prefer_support", "break_reminder", "ask_less"]);
  });
});
