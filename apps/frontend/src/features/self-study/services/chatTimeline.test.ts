import type { LessonManifest } from "@calm/attention";

import { describe, expect, it } from "vitest";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import { chatTimeline } from "./chatTimeline";

const manifest = {
  sections: [{ id: "a" }, { id: "b" }],
  actions: [{ id: "act", sectionId: "b" }],
} as unknown as LessonManifest;
const checkin = (id: string, logIndex: number, outcome: unknown) =>
  ({ id, logIndex, outcome }) as unknown as CheckinRecord;
const exchange = (logLength: number) => ({ question: "q", answer: null, sectionTitle: "s", logLength });
const none = { strategy: null, reflecting: false, manifest };

describe("chatTimeline", () => {
  it("places a question between the events before and after it", () => {
    const entries = chatTimeline({
      ...none,
      exchanges: [exchange(3)],
      checkins: [checkin("c1", 2, { kind: "skipped" }), checkin("c2", 3, { kind: "skipped" })],
    });
    expect(entries.map((entry) => entry.key)).toEqual(["c1", "q0", "c2"]);
  });

  it("names the section a chosen action leads to", () => {
    const [entry] = chatTimeline({
      ...none,
      exchanges: [],
      checkins: [checkin("c1", 0, { kind: "chose", actionId: "act" })],
    });
    expect(entry).toMatchObject({ kind: "checkin", number: 1, where: "section 2" });
  });

  it("marks only the latest check-in as underway while its support is unfinished", () => {
    const strategy = { support: "continue", sectionId: "a", label: "x", finished: false } as const;
    const entries = chatTimeline({
      ...none,
      strategy,
      exchanges: [],
      checkins: [checkin("c1", 0, { kind: "skipped" }), checkin("c2", 1, { kind: "skipped" })],
    });
    expect(entries.map((entry) => entry.kind === "checkin" && entry.underway)).toEqual([false, true]);
  });

  it("keeps a finished support underway only while reflecting", () => {
    const strategy = { support: "continue", sectionId: "a", label: "x", finished: true } as const;
    const checkins = [checkin("c1", 0, { kind: "skipped" })];
    const underway = (reflecting: boolean) => {
      const [entry] = chatTimeline({ ...none, strategy, reflecting, exchanges: [], checkins });
      return entry.kind === "checkin" && entry.underway;
    };
    expect([underway(false), underway(true)]).toEqual([false, true]);
  });
});
