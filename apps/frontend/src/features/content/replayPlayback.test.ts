import { describe, expect, it } from "vitest";

import { pauseAfter, transcriptAt } from "./replayPlayback";
import { ReplayEvent } from "./types";

const events: ReplayEvent[] = [
  { kind: "status", data: { working: true } },
  { kind: "agent_text", data: { part_id: "t", text: "Reading the lesson." } },
  { kind: "working_on", data: { tool: "read_draft" } },
  {
    kind: "tool",
    data: {
      tool: "read_draft",
      status: "completed",
      observed: "2 parts to write",
    },
  },
  { kind: "turn_done", data: { changed: true } },
];

describe("transcriptAt", () => {
  it("shows nothing before the first event", () => {
    expect(transcriptAt(events, 0).lines).toEqual([]);
  });

  it("shows the tool the agent has started while it runs", () => {
    const chat = transcriptAt(events, 3);
    expect(chat.working).toBe(true);
    expect(chat.workingOn).toBe("read_draft");
  });

  it("puts what the agent said into the call that follows it, as the live chat does", () => {
    const [line] = transcriptAt(events, 4).lines;
    expect(line).toMatchObject({
      from: "tool",
      said: "Reading the lesson.",
      observed: "2 parts to write",
    });
  });

  it("is idle and saved once every event has been shown", () => {
    const chat = transcriptAt(events, events.length);
    expect(chat.working).toBe(false);
    expect(chat.lines.at(-1)).toMatchObject({ from: "note", text: "Saved." });
  });
});

describe("pauseAfter", () => {
  it("is shorter at a higher speed", () => {
    const event = events[2];
    expect(pauseAfter(event, 4)).toBe(pauseAfter(event, 1) / 4);
  });
});
