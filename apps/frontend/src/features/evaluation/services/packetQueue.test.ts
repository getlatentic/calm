import { describe, expect, it } from "vitest";

import type { EvaluationPacketQueueItem } from "../types";

import { laneHref, packetHref, queuePosition } from "./packetQueue";

const rating = {
  rating_id: "R",
  evaluation_packet_id: "x",
  rater_id: "RT",
  hypothesis: "H1" as const,
  overall_score: 4,
  rubric_scores: {},
};
const item = (id: string, rated = false): EvaluationPacketQueueItem => ({
  evaluation_packet_id: id,
  packet_code: id,
  hypothesis: "H1",
  status: "assigned",
  rating: rated ? rating : null,
});

describe("hrefs", () => {
  it("name the lane in lower case, then the packet", () => {
    expect(laneHref("H2")).toBe("/research/rater/h2");
    expect(packetHref("H1", "EP-9")).toBe("/research/rater/h1/EP-9");
  });
});

describe("queuePosition", () => {
  const queue = [item("a", true), item("b"), item("c"), item("d", true)];

  it("places the packet one-based and counts what is rated and what remains", () => {
    expect(queuePosition(queue, "b", false)).toEqual({
      packetPosition: 2,
      queueLength: 4,
      completedCount: 2,
      remainingCount: 2,
      nextPacketId: "c",
    });
  });

  it("counts the open packet as done when its saved rating is not in the queue yet", () => {
    const position = queuePosition(queue, "b", true);
    expect(position.completedCount).toBe(3);
    expect(position.remainingCount).toBe(1);
  });

  it("counts the open packet once when the queue already shows it rated", () => {
    expect(queuePosition(queue, "a", true).completedCount).toBe(2);
  });

  it("skips the open packet and rated packets when it looks for the next one", () => {
    expect(queuePosition(queue, "c", false).nextPacketId).toBe("b");
    expect(queuePosition([item("a", true), item("b", true)], "a", false).nextPacketId).toBeNull();
  });

  it("has no position for a packet outside the queue and never goes below zero remaining", () => {
    const position = queuePosition([item("a", true)], "zzz", true);
    expect(position.packetPosition).toBeNull();
    expect(position.remainingCount).toBe(0);
  });

  it("is empty for an empty queue", () => {
    expect(queuePosition([], "a", false)).toEqual({
      packetPosition: null,
      queueLength: 0,
      completedCount: 0,
      remainingCount: 0,
      nextPacketId: null,
    });
  });
});
