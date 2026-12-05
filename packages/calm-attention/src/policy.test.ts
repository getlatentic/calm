import { describe, expect, it } from "vitest";

import type { AnySessionEvent, GazeFeatures } from "./events";

import { summariseEvidence } from "./evidence";
import { decide, masteryBand } from "./policy";
import { answer, CATALOG, ev } from "./test-helpers";
import { viewFor } from "./view";

const FEATURES: GazeFeatures = {
  windowMs: 20000,
  sampleCount: 380,
  validProportion: 0.95,
  outsideProportion: 0.97,
  quality: "valid",
};

function decision(mode: "S0" | "S1" | "S2", events: AnySessionEvent[], catalog = CATALOG) {
  return decide(mode, viewFor(mode, summariseEvidence(events)), catalog);
}

const kinds = (events: AnySessionEvent[], mode: "S0" | "S1" | "S2" = "S2") =>
  decision(mode, events).recommendations.map((r) => r.kind);

const gazeTrigger = (tsMs: number): AnySessionEvent[] => [
  ev(
    "checkin_triggered",
    { reason: "out_of_content", features: FEATURES, thresholdVersion: "t", cooldownRemainingMs: 0, shown: true },
    { tsMs, sectionId: "s2" },
  ),
  ev("learner_response", { to: "checkin", choice: "check_in" }, { tsMs: tsMs + 500, sectionId: "s2" }),
];

describe("mastery bands (S0)", () => {
  it("uses the CALM thresholds: below 50 remediate, 50 to below 75 reinforce, 75 and above extend", () => {
    expect(masteryBand(0.49)).toBe("remediate");
    expect(masteryBand(0.5)).toBe("reinforce");
    expect(masteryBand(0.74)).toBe("reinforce");
    expect(masteryBand(0.75)).toBe("extend");
  });

  it("recommends only approved material for the band", () => {
    const events = [answer("i1", false, { sectionId: "s2" }), answer("i2", false, { sectionId: "s2" })];
    const [first] = decision("S0", events).recommendations;
    expect(first).toMatchObject({ kind: "remediate", actionId: "recap-s2" });
  });

  it("abstains when no approved action fits the band", () => {
    const catalog = { ...CATALOG, actions: [] };
    expect(decision("S0", [answer("i1", false)], catalog).recommendations).toEqual([]);
  });

  it("never offers a withdrawn action or one approved for another version", () => {
    const withdrawn = {
      ...CATALOG,
      actions: CATALOG.actions.map((a) => (a.id === "recap-s2" ? { ...a, status: "withdrawn" as const } : a)),
    };
    const outdated = {
      ...CATALOG,
      actions: CATALOG.actions.map((a) => (a.id === "recap-s2" ? { ...a, approvedVersion: "2026.01" } : a)),
    };
    const events = [answer("i1", false, { sectionId: "s2" })];
    expect(decision("S0", events, withdrawn).recommendations.map((r) => r.actionId)).toEqual(["reread-s2"]);
    expect(decision("S0", events, outdated).recommendations.map((r) => r.actionId)).toEqual(["reread-s2"]);
  });

  it("always leaves the learner free to continue", () => {
    expect(decision("S2", [answer("i1", false)]).continueAlwaysAvailable).toBe(true);
  });
});

describe("S1: during-task support", () => {
  it("offers alternative approved practice on an error", () => {
    const events = [answer("i1", false, { sectionId: "s2" })];
    expect(decision("S1", events).recommendations.map((r) => r.kind)).toContain("offer_alternative_practice");
  });

  it("stops offering it once a strategy was enacted after the error", () => {
    const wrong = answer("i1", false, { sectionId: "s2", tsMs: 1000 });
    const chosen = ev(
      "strategy_selected",
      { support: "reread_section", actionId: "reread-s2", recommended: true },
      { sectionId: "s2", tsMs: 2000, eventId: "sel" },
    );
    const done = ev(
      "strategy_enacted",
      { support: "reread_section", actionId: "reread-s2", selectedEventId: "sel" },
      { sectionId: "s2", tsMs: 3000 },
    );
    expect(kinds([wrong, chosen, done], "S1")).not.toContain("offer_alternative_practice");
  });

  it("offers a reflection once an enacted strategy has been followed by an answer", () => {
    const chosen = ev(
      "strategy_selected",
      { support: "reread_section", actionId: "reread-s2", recommended: true },
      { sectionId: "s2", tsMs: 1000, eventId: "sel" },
    );
    const done = ev(
      "strategy_enacted",
      { support: "reread_section", actionId: "reread-s2", selectedEventId: "sel" },
      { sectionId: "s2", tsMs: 2000 },
    );
    const next = answer("i2", true, { sectionId: "s2", tsMs: 3000 });
    expect(kinds([chosen, done, next], "S1")).toContain("offer_reflection");
  });

  it("counts an answer in another section as the evidence that follows a reread", () => {
    const chosen = ev(
      "strategy_selected",
      { support: "reread_section", actionId: "reread-s2", recommended: true },
      { sectionId: "s2", tsMs: 1000, eventId: "sel" },
    );
    const done = ev(
      "strategy_enacted",
      { support: "reread_section", actionId: "reread-s2", selectedEventId: "sel" },
      { sectionId: "s2", tsMs: 2000 },
    );
    const next = answer("i2", true, { sectionId: "s4", tsMs: 3000 });
    expect(kinds([chosen, done, next], "S1")).toContain("offer_reflection");
  });

  it("does not credit a strategy that was selected but not enacted", () => {
    const chosen = ev(
      "strategy_selected",
      { support: "reread_section", actionId: "reread-s2", recommended: true },
      { sectionId: "s2", tsMs: 1000 },
    );
    const next = answer("i2", true, { sectionId: "s2", tsMs: 3000 });
    expect(kinds([chosen, next], "S1")).not.toContain("offer_reflection");
  });
});

describe("S2: attention-informed support (spec section 9)", () => {
  it("mindless reading: good gaze on content with a task-unrelated report is not called focused, and the report alone shapes the response", () => {
    const events = [
      ev("sensor_calibrated", { quality: "valid", meanErrorPx: 40, points: 9 }),
      ev("gaze_window_observed", { ...FEATURES, outsideProportion: 0.02 }, { sectionId: "s2" }),
      ev("thought_reported", { state: "task_unrelated" }, { origin: "random", sectionId: "s2", eventId: "r1" }),
      answer("i1", false, { sectionId: "s2" }),
    ];
    const withGaze = decision("S2", events);
    const withoutGaze = decision(
      "S2",
      events.filter((e) => e.kind !== "gaze_window_observed" && e.kind !== "sensor_calibrated"),
    );
    expect(withGaze).toEqual(withoutGaze);
    expect(withGaze.recommendations.map((r) => r.kind)).toContain("offer_section_recap");
  });

  it("productive looking away: a check-in, a task-related report and good answers lead to no remediation", () => {
    const events = [
      ...gazeTrigger(10000),
      ev("thought_reported", { state: "task_related" }, { origin: "detector_triggered", sectionId: "s2" }),
      answer("i1", true, { sectionId: "s2" }),
      answer("i2", true, { sectionId: "s2" }),
    ];
    const kindsOut = kinds(events);
    expect(kindsOut).not.toContain("offer_section_recap");
    expect(kindsOut).not.toContain("remediate");
    expect(kindsOut).not.toContain("offer_noticing_support");
  });

  it("a gaze-triggered prompt without a reported wandering produces no recommendation of its own", () => {
    expect(decision("S2", gazeTrigger(10000)).recommendations).toEqual([]);
  });

  it("repeated probe-caught unaware drift offers noticing support in S2 only", () => {
    const report = (id: string, ts: number): AnySessionEvent[] => [
      ev("thought_reported", { state: "task_unrelated" }, { origin: "random", sectionId: "s2", eventId: id, tsMs: ts }),
      ev("awareness_reported", { priorAwareness: false, refersToEventId: id }, { sectionId: "s2", tsMs: ts + 100 }),
    ];
    const events = [...report("r1", 1000), ...report("r2", 5000)];
    expect(kinds(events, "S2")).toContain("offer_noticing_support");
    expect(kinds(events, "S1")).not.toContain("offer_noticing_support");
  });

  it("one unaware report is not enough, and an aware one does not count", () => {
    const aware = [
      ev("thought_reported", { state: "task_unrelated" }, { origin: "random", eventId: "r1", tsMs: 1000 }),
      ev("awareness_reported", { priorAwareness: true, refersToEventId: "r1" }, { tsMs: 1100 }),
      ev("thought_reported", { state: "task_unrelated" }, { origin: "random", eventId: "r2", tsMs: 5000 }),
      ev("awareness_reported", { priorAwareness: false, refersToEventId: "r2" }, { tsMs: 5100 }),
    ];
    expect(kinds(aware)).not.toContain("offer_noticing_support");
  });

  it("self-caught drift followed by an enacted refocus is acknowledged; selection alone is not", () => {
    const caught = ev("self_caught_drift", {}, { origin: "self_caught", sectionId: "s2", tsMs: 1000 });
    const chosen = ev(
      "strategy_selected",
      { support: "reread_section", actionId: "reread-s2", recommended: true },
      { sectionId: "s2", tsMs: 2000, eventId: "sel" },
    );
    const done = ev(
      "strategy_enacted",
      { support: "reread_section", actionId: "reread-s2", selectedEventId: "sel" },
      { sectionId: "s2", tsMs: 3000 },
    );
    expect(kinds([caught, chosen])).not.toContain("acknowledge_refocus");
    expect(kinds([caught, chosen, done])).toContain("acknowledge_refocus");
  });

  it("offers a section recap only where a reported drift and an error meet", () => {
    const drift = ev("thought_reported", { state: "task_unrelated" }, { origin: "random", sectionId: "s2" });
    expect(kinds([drift, answer("i1", true, { sectionId: "s2" })])).not.toContain("offer_section_recap");
    expect(kinds([drift, answer("i1", false, { sectionId: "s3" })])).not.toContain("offer_section_recap");
    expect(kinds([drift, answer("i1", false, { sectionId: "s2" })])).toContain("offer_section_recap");
  });
});

describe("attention masking", () => {
  const performance = [answer("i1", false, { sectionId: "s2" }), answer("i2", true, { sectionId: "s2" })];
  const attention: AnySessionEvent[] = [
    ev("sensor_calibrated", { quality: "valid", meanErrorPx: 30, points: 9 }),
    ev("thought_reported", { state: "task_unrelated" }, { origin: "random", sectionId: "s2", eventId: "m1" }),
    ev("awareness_reported", { priorAwareness: false, refersToEventId: "m1" }),
    ev("thought_reported", { state: "task_unrelated" }, { origin: "random", sectionId: "s2", eventId: "m2" }),
    ev("awareness_reported", { priorAwareness: false, refersToEventId: "m2" }),
    ev("self_caught_drift", {}, { origin: "self_caught", sectionId: "s2" }),
    ...gazeTrigger(20000),
  ];

  it("leaves S0 and S1 views and decisions unchanged when attention events join the trace", () => {
    (["S0", "S1"] as const).forEach((mode) => {
      const without = summariseEvidence(performance);
      const withAttention = summariseEvidence([...performance, ...attention]);
      expect(viewFor(mode, withAttention)).toEqual(viewFor(mode, without));
      expect(decision(mode, [...performance, ...attention])).toEqual(decision(mode, performance));
    });
  });

  it("gives S0 and S1 no attention field at all", () => {
    const evidence = summariseEvidence([...performance, ...attention]);
    expect(Object.keys(viewFor("S0", evidence))).toEqual(["mode", "objectives"]);
    expect(Object.keys(viewFor("S1", evidence))).not.toContain("attention");
    expect(Object.keys(viewFor("S2", evidence))).toContain("attention");
  });

  it("refuses to decide a view under another mode", () => {
    const view = viewFor("S1", summariseEvidence(performance));
    expect(() => decide("S2", view, CATALOG)).toThrow();
  });
});
