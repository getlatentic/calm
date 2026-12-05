import { describe, expect, it } from "vitest";

import type { AnySessionEvent, EventKind } from "./events";

import { AdaptiveDecider } from "./adaptive";
import manifestJson from "./fixtures/lesson.manifest.json";
import { LearnerModel } from "./learner";
import { parseManifest } from "./lesson";
import { MemoryStore } from "./memory-store";
import { must } from "./must";
import { seeded } from "./random";
import { REPLAYS, type ReplaySegment, ReplaySensor } from "./replay";
import { Session } from "./session";

const manifest = parseManifest(manifestJson);
const RECT = { left: 100, top: 100, right: 700, bottom: 600 };
const GEOMETRY = { content: () => ({ x: 400, y: 350 }), away: () => ({ x: 1200, y: 800 }) };
const READING: readonly ReplaySegment[] = [{ durationMs: 900_000, region: "content" }];

function start(learner: LearnerModel, script: readonly ReplaySegment[] = READING, seed = 3) {
  let t = 1_000_000;
  let n = 0;
  const session = new Session({
    manifest,
    sessionId: "s",
    now: () => t,
    newId: () => {
      n += 1;
      return `ev${n}`;
    },
    random: seeded(seed),
    store: new MemoryStore(),
    learner,
    decider: () => new AdaptiveDecider(learner),
  });
  session.begin();
  session.setContext({ contentRect: RECT });
  session.useSensor(new ReplaySensor(script, GEOMETRY), { quality: "valid", meanErrorPx: null, points: 0 }, true);
  session.startLesson();
  const find = <K extends EventKind>(kind: K) =>
    session.recorder.events.filter((e): e is Extract<AnySessionEvent, { kind: K }> => e.kind === kind);
  /** Half-second ticks; a thought probe on screen is answered with `answer`. */
  const run = (ms: number, answer: "task_related" | "task_unrelated" = "task_related") => {
    for (let spent = 0; spent < ms; spent += 500) {
      t += 500;
      session.tick();
      if (session.getState().overlay?.kind === "probe") {
        session.submitThought(answer);
      }
    }
  };
  return { session, find, run, overlay: () => session.getState().overlay };
}

describe("learning from what the learner reports", () => {
  it("learns from a random thought probe against the window that preceded it", () => {
    const learner = new LearnerModel();
    const h = start(learner);
    h.run(150_000, "task_related");
    const labels = h.find("attention_label");
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((l) => l.origin === "random" && l.payload.learned && l.payload.features !== null)).toBe(true);
    expect(learner.profile.examples).toHaveLength(labels.length);
    expect(learner.profile.examples.every((e) => e.y === 0 && e.weight === 1)).toBe(true);
  });

  it("learns a reported drift as a positive label, trusted less than a random probe", () => {
    const learner = new LearnerModel();
    const h = start(learner);
    h.run(30_000);
    h.session.selfCaught();
    expect(learner.profile.selfCaught).toBe(1);
    const example = learner.profile.examples.at(-1);
    expect(example).toMatchObject({ y: 1, weight: 0.5 });
    expect(h.find("attention_label").at(-1)?.origin).toBe("self_caught");
  });

  it("does not learn from a window that did not exist yet, but still records the report", () => {
    const learner = new LearnerModel();
    const h = start(learner);
    h.run(5_000);
    h.session.selfCaught();
    expect(learner.profile.examples).toHaveLength(0);
    expect(h.find("attention_label").at(-1)?.payload).toMatchObject({
      thought: "task_unrelated",
      features: null,
      learned: false,
    });
  });

  it("counts a check-in the learner confirms, and one they do not", () => {
    const learner = new LearnerModel();
    const h = start(learner, REPLAYS.looksAway);
    let shown = false;
    for (let i = 0; i < 160 && !shown; i += 1) {
      h.run(500);
      shown = h.overlay()?.kind === "checkin";
    }
    expect(shown).toBe(true);
    h.session.respondToCheckin("check_in");
    h.session.submitThought("task_unrelated");
    expect(learner.profile.checkins).toEqual({ shown: 1, confirmed: 1 });
    expect(learner.profile.examples.at(-1)).toMatchObject({ y: 1, weight: 0.5 });
  });

  it("starts from a sensible rule: a learner who looks away still gets a check-in with no history", () => {
    const h = start(new LearnerModel(), REPLAYS.looksAway);
    for (let i = 0; i < 160 && h.find("checkin_triggered").length === 0; i += 1) {
      h.run(500);
    }
    expect(h.find("checkin_triggered")).toHaveLength(1);
    expect(h.find("session_started")[0]?.payload.decider).toMatch(/^adaptive-0.1\+0labels$/);
  });

  it("stays quiet for a learner who reads steadily", () => {
    const h = start(new LearnerModel());
    h.run(300_000);
    expect(h.find("checkin_triggered")).toHaveLength(0);
  });
});

describe("recommending what has helped this learner", () => {
  const optionsAfterDrift = (learner: LearnerModel) => {
    const h = start(learner);
    h.run(30_000);
    h.session.selfCaught();
    const overlay = h.overlay();
    if (overlay?.kind !== "support") {
      throw new Error("expected support options");
    }
    return overlay.options;
  };

  it("recommends the usual support with no history", () => {
    expect(optionsAfterDrift(new LearnerModel()).find((o) => o.recommended)?.support).toBe("reread_section");
  });

  it("recommends the support that helped this learner at least twice", () => {
    const learner = new LearnerModel();
    learner.observeSupport("practice", 1);
    learner.observeSupport("practice", 1);
    expect(optionsAfterDrift(learner).find((o) => o.recommended)?.support).toBe("practice");
  });

  it("learns which support helped from the reflection after it", () => {
    const learner = new LearnerModel();
    const h = start(learner);
    h.run(30_000);
    h.session.selfCaught();
    const overlay = h.overlay();
    if (overlay?.kind !== "support") {
      throw new Error("expected support options");
    }
    h.session.chooseSupport(
      must(
        overlay.options.find((o) => o.support === "reread_section"),
        "reread_section option",
      ),
    );
    h.run(10_000);
    h.session.itemAnswered({
      itemId: must(manifest.practice[0], "first practice item").id,
      correct: false,
      confidence: null,
      responseMs: 3_000,
    });
    expect(h.overlay()?.kind).toBe("reflection");
    h.session.submitReflection("yes", null);
    expect(learner.profile.supports.reread_section).toEqual({ tried: 1, helped: 1 });
  });
});

describe("learning from a note, where nothing is answered", () => {
  it("asks whether a reread helped when the learner moves on to another section", () => {
    const learner = new LearnerModel();
    const h = start(learner);
    h.session.enterSection("s1");
    h.run(30_000);
    h.session.selfCaught();
    const overlay = h.overlay();
    if (overlay?.kind !== "support") {
      throw new Error("expected support options");
    }
    const reread = must(
      overlay.options.find((o) => o.support === "reread_section"),
      "reread_section option",
    );
    h.session.chooseSupport(reread);
    h.session.enterSection(must(reread.sectionId, "reread section id"));
    h.run(10_000);
    expect(h.find("strategy_enacted")).toHaveLength(1);
    expect(h.overlay()).toBeNull();
    h.session.enterSection("s4");
    expect(h.overlay()?.kind).toBe("reflection");
    h.session.submitReflection("somewhat", null);
    expect(learner.profile.supports.reread_section).toEqual({ tried: 1, helped: 0.5 });
  });

  it("does not ask about a choice to carry on", () => {
    const h = start(new LearnerModel());
    h.session.enterSection("s1");
    h.run(30_000);
    h.session.selfCaught();
    const overlay = h.overlay();
    if (overlay?.kind !== "support") {
      throw new Error("expected support options");
    }
    h.session.chooseSupport(
      must(
        overlay.options.find((o) => o.support === "continue"),
        "continue option",
      ),
    );
    h.session.enterSection("s2");
    h.session.enterSection("s3");
    expect(h.overlay()).toBeNull();
  });

  it("asks once, not at every later move", () => {
    const h = start(new LearnerModel());
    h.session.enterSection("s1");
    h.run(30_000);
    h.session.selfCaught();
    const overlay = h.overlay();
    if (overlay?.kind !== "support") {
      throw new Error("expected support options");
    }
    const reread = must(
      overlay.options.find((o) => o.support === "reread_section"),
      "reread_section option",
    );
    h.session.chooseSupport(reread);
    h.session.enterSection(must(reread.sectionId, "reread section id"));
    h.run(10_000);
    h.session.enterSection("s3");
    h.session.submitReflection("yes", null);
    h.session.enterSection("s4");
    expect(h.overlay()).toBeNull();
    expect(h.find("reflection")).toHaveLength(1);
  });
});

describe("setting up", () => {
  it("can be closed without starting, and opened again without a second session start", () => {
    const learner = new LearnerModel();
    let t = 0;
    const session = new Session({
      manifest,
      sessionId: "s",
      now: () => t,
      newId: () => {
        t += 1;
        return String(t);
      },
      random: seeded(1),
      store: new MemoryStore(),
      learner,
    });
    session.begin();
    session.cancelSetup();
    expect(session.getState().phase).toBe("idle");
    session.begin();
    expect(session.getState().phase).toBe("setup");
    expect(session.recorder.events.filter((e) => e.kind === "session_started")).toHaveLength(1);
  });

  it("does not cancel a session that has started", () => {
    const h = start(new LearnerModel());
    h.session.cancelSetup();
    expect(h.session.getState().phase).toBe("active");
  });
});

describe("a break at the learner's own time", () => {
  it("is offered once, at the chosen time, and pauses sensing when taken", () => {
    const learner = new LearnerModel();
    learner.applyChange({ preferences: { breakAfterMs: 120_000 } });
    const h = start(learner);
    h.run(110_000);
    expect(h.find("break_suggested")).toHaveLength(0);
    h.run(15_000);
    expect(h.overlay()).toEqual({ kind: "break", afterMs: 120_000 });
    h.session.respondToBreak("take_break");
    expect(h.session.getState().sensor.consent).toBe("paused");
    h.run(300_000);
    expect(h.find("break_suggested")).toHaveLength(1);
    expect(h.find("break_response")[0]?.payload.choice).toBe("take_break");
  });

  it("is not offered when the learner has not asked for one", () => {
    const h = start(new LearnerModel());
    h.run(400_000);
    expect(h.find("break_suggested")).toHaveLength(0);
  });
});

describe("suggestions from the learner's history", () => {
  it("are offered at the end, applied only on request, and change what happens next", () => {
    const learner = new LearnerModel();
    for (let i = 0; i < 4; i += 1) {
      learner.observeSupport("worked_example", 1);
    }
    const h = start(learner);
    h.run(10_000);
    h.session.finish();
    const [offered] = h.session.getState().suggestions;
    expect(offered?.id).toBe("prefer_support");
    h.session.respondToSuggestion("prefer_support", true);
    expect(learner.profile.preferences.preferredSupport).toBe("worked_example");
    expect(h.session.getState().suggestions).toEqual([]);
    expect(h.find("suggestion_response")[0]?.payload).toEqual({ suggestion: "prefer_support", accepted: true });
    expect(learner.ranking()[0]).toBe("worked_example");
  });

  it("change nothing when declined", () => {
    const learner = new LearnerModel();
    for (let i = 0; i < 4; i += 1) {
      learner.observeSupport("worked_example", 1);
    }
    const h = start(learner);
    h.run(10_000);
    h.session.finish();
    h.session.respondToSuggestion("prefer_support", false);
    expect(learner.profile.preferences.preferredSupport).toBeNull();
    expect(h.find("suggestion_response")[0]?.payload.accepted).toBe(false);
  });

  it("ignore an id that was not offered", () => {
    const h = start(new LearnerModel());
    h.session.finish();
    h.session.respondToSuggestion("ask_less", true);
    expect(h.find("suggestion_response")).toHaveLength(0);
  });
});
