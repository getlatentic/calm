import { describe, expect, it } from "vitest";

import type { AnySessionEvent, EventKind } from "./events";

import { DEFAULT_TRIGGER, type TriggerConfig } from "./config";
import manifestJson from "./fixtures/lesson.manifest.json";
import { parseManifest } from "./lesson";
import { MemoryStore } from "./memory-store";
import { must } from "./must";
import { seeded } from "./random";
import { REPLAYS, type ReplaySegment, ReplaySensor } from "./replay";
import { ENACT_DWELL_MS, type Intent, Session } from "./session";

const manifest = parseManifest(manifestJson);
const RECT = { left: 100, top: 100, right: 700, bottom: 600 };
const GEOMETRY = { content: () => ({ x: 400, y: 350 }), away: () => ({ x: 1200, y: 800 }) };

class Clock {
  t = 1_000_000;
  now = () => this.t;
}

function build(seed = 3, trigger?: TriggerConfig) {
  const clock = new Clock();
  const store = new MemoryStore();
  let n = 0;
  const session = new Session({
    manifest,
    sessionId: "s",
    now: clock.now,
    newId: () => {
      n += 1;
      return `ev${n}`;
    },
    random: seeded(seed),
    store,
    ...(trigger === undefined ? {} : { trigger }),
  });
  const intents: Intent[] = [];
  session.onIntent((i) => intents.push(i));
  const kinds = () => session.recorder.events.map((e) => e.kind);
  const find = <K extends EventKind>(kind: K) =>
    session.recorder.events.filter((e): e is Extract<AnySessionEvent, { kind: K }> => e.kind === kind);
  /** Advances the clock in half-second ticks, as the page's timer would. */
  const run = (ms: number, until?: () => boolean) => {
    for (let spent = 0; spent < ms; spent += 500) {
      clock.t += 500;
      session.tick();
      if (until?.()) {
        return true;
      }
    }
    return until === undefined;
  };
  return { session, clock, store, intents, kinds, find, run };
}

function startWithReplay(script: readonly ReplaySegment[] = REPLAYS.looksAway, seed = 3, trigger?: TriggerConfig) {
  const h = build(seed, trigger);
  h.session.begin();
  h.session.setContext({ contentRect: RECT });
  h.session.useSensor(new ReplaySensor(script, GEOMETRY), { quality: "valid", meanErrorPx: null, points: 0 }, true);
  h.session.startLesson();
  return h;
}

const overlay = (h: ReturnType<typeof build>) => h.session.getState().overlay;

describe("the learner journey", () => {
  it("runs from a gaze check-in through report, awareness, support, practice and reflection", () => {
    const h = startWithReplay();
    // Random probes are independent of the check-in; answer any that arrive before it.
    const reached = h.run(120_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return overlay(h)?.kind === "checkin";
    });
    expect(reached).toBe(true);
    expect(h.find("checkin_triggered")).toHaveLength(1);

    h.session.respondToCheckin("check_in");
    expect(overlay(h)).toEqual({ kind: "probe", origin: "detector_triggered" });
    h.session.submitThought("task_unrelated");
    expect(overlay(h)?.kind).toBe("awareness");
    h.session.submitAwareness(true);

    const support = overlay(h);
    expect(support?.kind).toBe("support");
    if (support?.kind !== "support") {
      throw new Error("expected support options");
    }
    expect(support.options.map((o) => o.support)).toEqual(
      expect.arrayContaining(["reread_section", "practice", "continue"]),
    );
    const reread = must(
      support.options.find((o) => o.support === "reread_section"),
      "reread_section option",
    );
    expect(reread.recommended).toBe(true);

    h.session.chooseSupport(reread);
    expect(h.intents).toEqual([{ type: "navigate", sectionId: reread.sectionId, actionId: reread.actionId }]);
    expect(h.find("strategy_selected")).toHaveLength(1);
    expect(h.find("strategy_enacted")).toHaveLength(0);

    // Selecting is not enacting: the learner has to spend time in the section.
    h.session.enterSection(must(reread.sectionId, "reread section id"));
    h.run(ENACT_DWELL_MS + 1_000);
    expect(h.find("strategy_enacted")).toHaveLength(1);

    h.session.itemAnswered({ itemId: "p1", correct: true, confidence: "very", responseMs: 5000 });
    expect(overlay(h)?.kind).toBe("reflection");
    h.session.submitReflection("yes", "Rereading helped.");
    expect(overlay(h)).toBeNull();
    expect(h.find("reflection")).toHaveLength(1);
  });

  it("opens the lesson directly: no forethought, goal or prediction event is ever recorded", () => {
    const h = startWithReplay();
    h.run(60_000, () => overlay(h)?.kind === "checkin");
    const legacy: EventKind[] = ["goal_set", "prediction_submitted", "strategy_planned"];
    expect(h.kinds().filter((k) => legacy.includes(k))).toEqual([]);
  });

  it("a self-caught drift goes straight to support options and is logged with its origin", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    expect(overlay(h)?.kind).toBe("support");
    expect(h.find("self_caught_drift")[0]?.origin).toBe("self_caught");
  });

  it("selecting continue is a complete choice and enacts at once", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    const support = overlay(h);
    if (support?.kind !== "support") {
      throw new Error("expected support");
    }
    h.session.chooseSupport(
      must(
        support.options.find((o) => o.support === "continue"),
        "continue option",
      ),
    );
    expect(h.find("strategy_enacted")).toHaveLength(1);
    expect(overlay(h)).toBeNull();
  });

  it("practice counts as enacted only once a follow-up question is answered", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    const support = overlay(h);
    if (support?.kind !== "support") {
      throw new Error("expected support");
    }
    h.session.chooseSupport(
      must(
        support.options.find((o) => o.support === "practice"),
        "practice option",
      ),
    );
    expect(h.intents[0]).toMatchObject({ type: "open_practice" });
    expect(h.find("strategy_enacted")).toHaveLength(0);
    h.session.itemAnswered({ itemId: "p1", correct: false, confidence: "somewhat", responseMs: 4000 });
    expect(h.find("strategy_enacted")).toHaveLength(1);
    expect(h.find("item_answered")[0]?.payload.followsEventId).toBe(h.find("strategy_selected")[0]?.eventId);
  });
});

describe("the learner's own end to a strategy", () => {
  it("a finished worked example is enacted at once and asks whether it helped, before any dwell or move", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    const support = overlay(h);
    if (support?.kind !== "support") {
      throw new Error("expected support");
    }
    const example = must(
      support.options.find((o) => o.support === "worked_example") ??
        support.options.find((o) => o.support === "reread_section"),
      "support option",
    );
    h.session.chooseSupport(example);
    expect(h.find("strategy_enacted")).toHaveLength(0);

    h.session.finishStrategy();
    const enacted = h.find("strategy_enacted");
    expect(enacted).toHaveLength(1);
    expect(overlay(h)).toMatchObject({
      kind: "reflection",
      refersToEventId: must(enacted[0], "enacted event").eventId,
    });
    h.session.submitReflection("yes", null);

    // Saying done again asks nothing more.
    h.session.finishStrategy();
    expect(overlay(h)).toBeNull();
    expect(h.find("strategy_enacted")).toHaveLength(1);
  });

  it("after the dwell already counted it, done still asks once whether it helped", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    const support = overlay(h);
    if (support?.kind !== "support") {
      throw new Error("expected support");
    }
    const reread = must(
      support.options.find((o) => o.support === "reread_section"),
      "reread_section option",
    );
    h.session.chooseSupport(reread);
    h.session.enterSection(must(reread.sectionId, "reread section id"));
    h.run(ENACT_DWELL_MS + 1_000, () => overlay(h) !== null);
    expect(h.find("strategy_enacted")).toHaveLength(1);

    h.session.finishStrategy();
    expect(overlay(h)?.kind).toBe("reflection");
    expect(h.find("strategy_enacted")).toHaveLength(1);
  });
});

describe("the gaze readout", () => {
  it("keeps the last half-minute in slots: on the note while reading, then away once the replay looks away", () => {
    const h = startWithReplay();
    h.run(6_000);
    const reading = must(h.session.getState().trail, "trail");
    expect(reading).toHaveLength(30);
    expect(reading.slice(-5)).toEqual(["on", "on", "on", "on", "on"]);
    expect(reading.slice(0, 20).every((slot) => slot === "none")).toBe(true);

    h.run(12_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return false;
    });
    expect(must(h.session.getState().trail, "trail").slice(-5)).toEqual(["away", "away", "away", "away", "away"]);
  });

  it("gaze on a neutral region, such as the chat, is neither on nor away and never brings a check-in", () => {
    const h = build();
    h.session.begin();
    h.session.setContext({ contentRect: RECT, neutralRects: [{ left: 1000, top: 600, right: 1400, bottom: 1000 }] });
    h.session.useSensor(
      new ReplaySensor(REPLAYS.looksAway, GEOMETRY),
      { quality: "valid", meanErrorPx: null, points: 0 },
      true,
    );
    h.session.startLesson();
    // The replay looks away from 8 s to 38 s: well past the window that would bring a check-in.
    h.run(36_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return false;
    });
    expect(h.find("checkin_triggered")).toHaveLength(0);
    expect(must(h.session.getState().trail, "trail").slice(-5)).toEqual([
      "neutral",
      "neutral",
      "neutral",
      "neutral",
      "neutral",
    ]);
  });
});

describe("random probes", () => {
  it("shows three probes in a 12 minute session, spaced at least 90 seconds apart", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    const shownAt: number[] = [];
    h.run(12 * 60_000, () => {
      if (overlay(h)?.kind === "probe") {
        shownAt.push(h.session.recorder.elapsedMs());
        h.session.submitThought("task_related");
      }
      return false;
    });
    expect(shownAt).toHaveLength(3);
    expect(must(shownAt[1], "second probe") - must(shownAt[0], "first probe")).toBeGreaterThanOrEqual(89_000);
    expect(must(shownAt[2], "third probe") - must(shownAt[1], "second probe")).toBeGreaterThanOrEqual(89_000);
    expect(h.find("probe_shown").every((e) => e.origin === "random")).toBe(true);
  });

  it("is independent of the sensor: the same seed gives the same probe times with and without a camera", () => {
    const times = (withCamera: boolean) => {
      const h = build(11);
      h.session.begin();
      h.session.setContext({ contentRect: RECT });
      if (withCamera) {
        h.session.useSensor(
          new ReplaySensor(REPLAYS.steadyReading, GEOMETRY),
          { quality: "valid", meanErrorPx: null, points: 0 },
          true,
        );
      } else {
        h.session.declineSensor();
      }
      h.session.startLesson();
      h.run(12 * 60_000, () => {
        if (overlay(h)?.kind === "probe") {
          h.session.submitThought("task_related");
        }
        return false;
      });
      return h.find("probe_shown").map((e) => e.payload.scheduledAtMs);
    };
    expect(times(true)).toEqual(times(false));
  });

  it("defers a due probe while an answer is being entered and shows it afterwards", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.setContext({ answerEntryActive: true });
    h.run(5 * 60_000);
    expect(overlay(h)).toBeNull();
    expect(h.find("probe_deferred").length).toBeGreaterThan(0);
    expect(h.find("probe_deferred")[0]?.payload.reason).toBe("answer_entry");
    h.session.setContext({ answerEntryActive: false });
    h.run(10_000);
    expect(overlay(h)?.kind).toBe("probe");
  });

  it("logs a dismissed probe and shows no awareness question for it", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.run(5 * 60_000, () => overlay(h)?.kind === "probe");
    h.session.skipProbe();
    expect(h.find("probe_dismissed")).toHaveLength(1);
    expect(overlay(h)).toBeNull();
  });
});

describe("sensor boundaries", () => {
  it("a declined camera never produces a gaze check-in; probes and the lesson carry on", () => {
    const h = build();
    h.session.begin();
    h.session.declineSensor();
    h.session.startLesson();
    h.run(12 * 60_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return false;
    });
    expect(h.find("checkin_triggered")).toHaveLength(0);
    expect(h.find("probe_shown")).toHaveLength(3);
  });

  it("poor tracking never triggers and records the abstention", () => {
    const h = startWithReplay(REPLAYS.poorTracking);
    h.session.setContext({ contentRect: RECT });
    h.run(55_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return false;
    });
    expect(h.find("checkin_triggered")).toHaveLength(0);
  });

  it("support paused: no check-in while paused, and it resumes", () => {
    const h = startWithReplay(REPLAYS.looksAway);
    h.session.pauseSupport();
    h.run(50_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return false;
    });
    expect(h.find("checkin_triggered")).toHaveLength(0);
    expect(h.find("sensor_permission").map((e) => e.payload.state)).toContain("paused");
    h.session.resumeSupport();
    expect(h.session.getState().sensor.consent).toBe("granted");
  });

  it("never asks a gaze check-in while an answer is being entered", () => {
    const h = startWithReplay(REPLAYS.looksAway);
    h.session.setContext({ answerEntryActive: true });
    h.run(50_000, () => false);
    expect(h.find("checkin_triggered")).toHaveLength(0);
  });

  it("closes a check-in nobody answers, and logs the timeout", () => {
    const h = startWithReplay(REPLAYS.looksAway);
    h.run(120_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.skipProbe();
      }
      return overlay(h)?.kind === "checkin";
    });
    h.run(50_000);
    expect(h.find("checkin_dismissed").map((e) => e.payload.reason)).toContain("timeout");
  });

  it("records the threshold version and features with every check-in decision", () => {
    const h = startWithReplay(REPLAYS.looksAway);
    h.run(60_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.skipProbe();
      }
      return overlay(h)?.kind === "checkin";
    });
    const [trigger] = h.find("checkin_triggered");
    expect(trigger?.payload.thresholdVersion).toMatch(/^heuristic-/);
    expect(trigger?.payload.features.validProportion).toBeGreaterThan(0.8);
    expect(h.find("checkin_considered")[0]?.payload.outcome).toBe("trigger");
  });
});

describe("review and export", () => {
  it("summarises observations and choices without an attention score", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    const support = overlay(h);
    if (support?.kind !== "support") {
      throw new Error("expected support");
    }
    h.session.chooseSupport(
      must(
        support.options.find((o) => o.support === "continue"),
        "continue option",
      ),
    );
    h.session.finish();
    const summary = h.session.summary();
    expect(summary.selfCaught).toBe(1);
    expect(Object.keys(summary).join(",")).not.toMatch(/attention|score|focus/i);
    expect(h.session.getState().phase).toBe("review");
  });

  it("exports anonymous JSON with times relative to the session and no free text unless asked", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    const support = overlay(h);
    if (support?.kind !== "support") {
      throw new Error("expected support");
    }
    const reread = must(
      support.options.find((o) => o.support === "reread_section"),
      "reread_section option",
    );
    h.session.chooseSupport(reread);
    h.session.enterSection(must(reread.sectionId, "reread section id"));
    h.run(ENACT_DWELL_MS + 1_000);
    h.session.itemAnswered({ itemId: "p1", correct: true, confidence: null, responseMs: 3000 });
    h.session.submitReflection("yes", "my private note");
    h.session.finish();
    const without = h.session.exportSession(false);
    const withText = h.session.exportSession(true);
    expect(JSON.stringify(without)).not.toContain("my private note");
    expect(JSON.stringify(withText)).toContain("my private note");
    expect(Math.max(...without.events.map((e) => e.tsMs))).toBeLessThan(10 * 60_000);
    expect(JSON.stringify(without)).not.toMatch(/"x":|"y":|video|frame/);
  });

  it("stores every event it records", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.selfCaught();
    expect(h.store.stored.get("s")).toHaveLength(h.session.recorder.events.length);
  });
});

describe("configurable thresholds", () => {
  const checkinAt = (trigger?: TriggerConfig) => {
    const h = startWithReplay(REPLAYS.looksAway, 3, trigger);
    const seen: { at: null | number } = { at: null };
    h.run(120_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      if (overlay(h)?.kind === "checkin") {
        seen.at = h.session.recorder.elapsedMs();
      }
      return seen.at !== null;
    });
    return { at: seen.at, h };
  };

  it("records the thresholds a session ran with, and says when they are not the defaults", () => {
    const custom = {
      ...DEFAULT_TRIGGER,
      offContentDwellMs: 10_000,
      minOutsideProportion: 0.6,
      thresholdVersion: "heuristic-0.1+custom",
    };
    const { h } = checkinAt(custom);
    const started = h.find("session_started")[0]?.payload;
    expect(started?.thresholdVersion).toBe("heuristic-0.1+custom");
    expect(started?.thresholds).toMatchObject({
      offContentDwellMs: 10_000,
      minOutsideProportion: 0.6,
      cooldownMs: 120_000,
    });
    expect(h.find("checkin_triggered")[0]?.payload.thresholdVersion).toBe("heuristic-0.1+custom");
  });

  it("a shorter window and a lower away share bring the check-in earlier", () => {
    const standard = checkinAt().at;
    const eager = checkinAt({
      ...DEFAULT_TRIGGER,
      offContentDwellMs: 10_000,
      minOutsideProportion: 0.6,
      thresholdVersion: "heuristic-0.1+custom",
    }).at;
    expect(standard).not.toBeNull();
    expect(eager).not.toBeNull();
    expect(must(eager, "eager check-in")).toBeLessThan(must(standard, "standard check-in") - 5_000);
  });

  it("publishes the latest gaze window for the readout, rounded, once a section has run a full window", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.run(10_000);
    expect(h.session.getState().gaze).toBeNull();
    h.run(15_000, () => {
      if (overlay(h)?.kind === "probe") {
        h.session.submitThought("task_related");
      }
      return false;
    });
    const { gaze } = h.session.getState();
    expect(gaze).not.toBeNull();
    expect(must(gaze, "gaze window").outsideProportion).toBe(0);
    expect(must(gaze, "gaze window").validProportion).toBeGreaterThan(0.9);
  });
});

describe("what the learner does besides reading", () => {
  it("records whose pause it was, so time away from the tab is told apart from the learner's own pause", () => {
    const h = startWithReplay(REPLAYS.steadyReading);
    h.session.pauseSupport("away");
    h.session.resumeSupport("away");
    h.session.pauseSupport();
    expect(
      h
        .find("sensor_permission")
        .slice(-3)
        .map((e) => [e.payload.state, e.payload.reason]),
    ).toEqual([
      ["paused", "away"],
      ["resumed", "away"],
      ["paused", "learner"],
    ]);
  });

  it("records window, idle and scroll signals against the section, and only while the lesson runs", () => {
    const h = build();
    h.session.noteInteraction("window", "left");
    expect(h.find("interaction")).toHaveLength(0);

    const started = startWithReplay(REPLAYS.steadyReading);
    started.session.noteInteraction("window", "left");
    started.session.noteInteraction("idle", "start");
    started.session.noteInteraction("scroll", "320px");
    expect(started.find("interaction").map((e) => [e.payload.type, e.payload.detail])).toEqual([
      ["window", "left"],
      ["idle", "start"],
      ["scroll", "320px"],
    ]);
  });
});
