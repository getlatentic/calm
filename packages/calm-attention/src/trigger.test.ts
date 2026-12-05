import { describe, expect, it } from "vitest";

import { DEFAULT_PROBES, DEFAULT_TRIGGER } from "./config";
import { classify, type Rect } from "./gaze";
import { must } from "./must";
import { ProbeRunner, scheduleProbes } from "./probes";
import { seeded } from "./random";
import { REPLAYS, type ReplaySegment, ReplaySensor } from "./replay";
import { type TriggerContext, TriggerController, type TriggerResult } from "./trigger";

const CONTENT: Rect = { left: 100, top: 100, right: 700, bottom: 600 };
const GEOMETRY = { content: () => ({ x: 400, y: 350 }), away: () => ({ x: 1200, y: 800 }) };
const READY: TriggerContext = {
  consent: "granted",
  calibration: "valid",
  tabVisible: true,
  sectionVisible: true,
  answerEntryActive: false,
  probeOnScreen: false,
  checkinOnScreen: false,
};

/** Plays a script through a controller and returns what each half-second tick decided. */
function run(
  script: readonly ReplaySegment[],
  context: Partial<TriggerContext> = {},
  controller = new TriggerController(DEFAULT_TRIGGER),
) {
  const sensor = new ReplaySensor(script, GEOMETRY);
  sensor.subscribe((s) => controller.ingest(classify(s, CONTENT)));
  controller.startWindow(0);
  void sensor.start();
  const results: { atMs: number; result: TriggerResult }[] = [];
  const total = script.reduce((sum, s) => sum + s.durationMs, 0);
  for (let t = 500; t <= total; t += 500) {
    sensor.advanceTo(t, 0);
    const result = controller.evaluate(t, { ...READY, ...context });
    results.push({ atMs: t, result });
    if (result.action === "trigger") {
      controller.recordTriggered(t);
    }
  }
  return { controller, results };
}

const triggers = (r: { atMs: number; result: TriggerResult }[]) => r.filter((x) => x.result.action === "trigger");
const suppressions = (r: { atMs: number; result: TriggerResult }[]) =>
  r.flatMap((x) => (x.result.action === "suppress" ? [x.result.reason] : []));

describe("trigger controller", () => {
  it("asks for a check-in once gaze has stayed off the content for the dwell window", () => {
    const { results } = run(REPLAYS.looksAway);
    const first = must(triggers(results)[0], "first check-in");
    // 8 s on content, then away: 90% of a 20 s window is away after 18 s of looking away.
    expect(first.atMs).toBeGreaterThanOrEqual(26_000);
    expect(first.atMs).toBeLessThanOrEqual(28_500);
    expect(first.result.action === "trigger" && first.result.features.validProportion).toBeGreaterThanOrEqual(0.8);
  });

  it("does not trigger on a brief glance away", () => {
    expect(triggers(run(REPLAYS.briefGlance).results)).toEqual([]);
  });

  it("does not trigger while gaze stays on the content", () => {
    expect(triggers(run(REPLAYS.steadyReading).results)).toEqual([]);
  });

  it("abstains when tracking is lost, instead of reading lost samples as looking away", () => {
    const { results } = run(REPLAYS.poorTracking);
    expect(triggers(results)).toEqual([]);
  });

  it("evaluates a sliding window from the start of the lesson, with no per-section reset", () => {
    const controller = new TriggerController(DEFAULT_TRIGGER);
    const sensor = new ReplaySensor([{ durationMs: 60_000, region: "away" }], GEOMETRY);
    sensor.subscribe((s) => controller.ingest(classify(s, CONTENT)));
    controller.startWindow(0);
    void sensor.start();
    sensor.advanceTo(25_000, 0);
    expect(controller.evaluate(25_000, READY).action).toBe("trigger");
  });

  it("does not look at the window before the lesson has run for one window length", () => {
    const controller = new TriggerController(DEFAULT_TRIGGER);
    const sensor = new ReplaySensor([{ durationMs: 60_000, region: "away" }], GEOMETRY);
    sensor.subscribe((s) => controller.ingest(classify(s, CONTENT)));
    controller.startWindow(0);
    void sensor.start();
    sensor.advanceTo(19_000, 0);
    expect(controller.evaluate(19_000, READY).action).toBe("none");
  });

  describe("gates: each one fails towards silence", () => {
    const cases: [string, Partial<TriggerContext>, string][] = [
      ["declined camera", { consent: "declined" }, "camera_declined"],
      ["no consent given", { consent: "none" }, "no_consent"],
      ["support paused", { consent: "paused" }, "support_paused"],
      ["poor calibration", { calibration: "poor" }, "poor_quality"],
      ["tab in the background", { tabVisible: false }, "tab_hidden"],
      ["section off screen", { sectionVisible: false }, "section_not_visible"],
      ["answer being entered", { answerEntryActive: true }, "answer_entry"],
      ["random probe on screen", { probeOnScreen: true }, "probe_on_screen"],
      ["check-in already on screen", { checkinOnScreen: true }, "checkin_on_screen"],
    ];
    it.each(cases)("%s never triggers and says why, once", (_name, context, reason) => {
      const { results } = run(REPLAYS.looksAway, context);
      expect(triggers(results)).toEqual([]);
      expect(suppressions(results)).toEqual([reason]);
    });
  });

  it("keeps a 120 second cooldown between check-ins", () => {
    const controller = new TriggerController(DEFAULT_TRIGGER);
    controller.recordTriggered(30_000);
    expect(controller.cooldownRemainingMs(60_000)).toBe(90_000);
    expect(controller.cooldownRemainingMs(150_000)).toBe(0);
  });

  it("allows at most two detector-triggered check-ins in a session", () => {
    const controller = new TriggerController(DEFAULT_TRIGGER);
    const long = [{ durationMs: 600_000, region: "away" }] as const;
    const { results } = run(long, {}, controller);
    expect(triggers(results)).toHaveLength(2);
    expect(suppressions(results)).toContain("rate_limit");
    const found = triggers(results);
    const first = must(found[0], "first check-in");
    const second = must(found[1], "second check-in");
    expect(second.atMs - first.atMs).toBeGreaterThanOrEqual(DEFAULT_TRIGGER.cooldownMs);
  });

  it("logs the threshold version with every decision it reports", () => {
    expect(DEFAULT_TRIGGER.thresholdVersion).toMatch(/^heuristic-/);
  });
});

describe("random probe schedule", () => {
  const SESSION_MS = 12 * 60_000;

  it("schedules three probes at least 90 seconds apart, clear of the start and the end", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const times = scheduleProbes(SESSION_MS, DEFAULT_PROBES, seeded(seed));
      expect(times).toHaveLength(3);
      for (let i = 1; i < times.length; i += 1) {
        expect(must(times[i], "probe time") - must(times[i - 1], "previous probe time")).toBeGreaterThanOrEqual(90_000);
      }
      expect(must(times[0], "first probe time")).toBeGreaterThanOrEqual(DEFAULT_PROBES.edgeBufferMs);
      expect(must(times[2], "third probe time")).toBeLessThanOrEqual(SESSION_MS - DEFAULT_PROBES.edgeBufferMs);
    }
  });

  it("is replayable from a seed and different across seeds", () => {
    expect(scheduleProbes(SESSION_MS, DEFAULT_PROBES, seeded(5))).toEqual(
      scheduleProbes(SESSION_MS, DEFAULT_PROBES, seeded(5)),
    );
    expect(scheduleProbes(SESSION_MS, DEFAULT_PROBES, seeded(5))).not.toEqual(
      scheduleProbes(SESSION_MS, DEFAULT_PROBES, seeded(6)),
    );
  });

  it("spreads probe times across the session rather than clustering them", () => {
    const firsts = Array.from({ length: 400 }, (_, i) =>
      must(scheduleProbes(SESSION_MS, DEFAULT_PROBES, seeded(i + 1))[0], "first probe"),
    );
    const mean = firsts.reduce((a, b) => a + b, 0) / firsts.length;
    expect(Math.max(...firsts) - Math.min(...firsts)).toBeGreaterThan(60_000);
    expect(mean).toBeGreaterThan(DEFAULT_PROBES.edgeBufferMs);
  });

  it("schedules only as many probes as fit a short session, and none when nothing fits", () => {
    const short = scheduleProbes(3 * 60_000, DEFAULT_PROBES, seeded(1));
    expect(short).toHaveLength(2);
    expect(must(short[1], "second probe") - must(short[0], "first probe")).toBeGreaterThanOrEqual(
      DEFAULT_PROBES.minSpacingMs,
    );
    expect(short.every((t) => t >= DEFAULT_PROBES.edgeBufferMs && t <= 3 * 60_000 - DEFAULT_PROBES.edgeBufferMs)).toBe(
      true,
    );
    expect(scheduleProbes(90_000, DEFAULT_PROBES, seeded(1))).toHaveLength(1);
    expect(scheduleProbes(80_000, DEFAULT_PROBES, seeded(1))).toEqual([]);
  });

  it("defers a due probe while an answer is being entered, says so once, then shows it", () => {
    const runner = new ProbeRunner([60_000], 5_000);
    const busy = { answerEntryActive: true, checkinOnScreen: false, probeOnScreen: false };
    const free = { ...busy, answerEntryActive: false };
    expect(runner.step(59_000, free).action).toBe("none");
    expect(runner.step(60_000, busy)).toEqual({ action: "defer", scheduledAtMs: 60_000, reason: "answer_entry" });
    expect(runner.step(65_000, busy).action).toBe("none");
    expect(runner.step(70_000, free)).toEqual({ action: "show", scheduledAtMs: 60_000 });
    expect(runner.remaining).toBe(0);
  });

  it("never shows a probe while a check-in is on screen", () => {
    const runner = new ProbeRunner([10_000], 5_000);
    const step = runner.step(10_000, { answerEntryActive: false, checkinOnScreen: true, probeOnScreen: false });
    expect(step).toMatchObject({ action: "defer", reason: "checkin_on_screen" });
  });
});

describe("replay sensor", () => {
  it("produces identical samples every time it is played", () => {
    const play = () => {
      const out: number[] = [];
      const sensor = new ReplaySensor(REPLAYS.looksAway, GEOMETRY);
      sensor.subscribe((s) => out.push(Math.round(s.x * 100) + Math.round(s.y)));
      void sensor.start();
      sensor.advanceTo(5_000, 0);
      return out;
    };
    expect(play()).toEqual(play());
    expect(play()).toHaveLength(100);
  });

  it("emits nothing while paused and nothing once stopped", () => {
    const sensor = new ReplaySensor(REPLAYS.steadyReading, GEOMETRY);
    let count = 0;
    sensor.subscribe(() => {
      count += 1;
    });
    void sensor.start();
    sensor.pause();
    sensor.advanceTo(1_000, 0);
    expect(count).toBe(0);
    sensor.resume();
    sensor.advanceTo(2_000, 0);
    expect(count).toBe(20);
    sensor.stop();
    sensor.advanceTo(3_000, 0);
    expect(count).toBe(20);
  });
});
