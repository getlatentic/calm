import { describe, expect, it } from "vitest";

import { connectionView, eventRowView } from "./liveEventRow";

const entry = (extra: object) => ({ type: "progress", flow: "students", phase: "p", ...extra }) as never;

describe("eventRowView", () => {
  it("names known flows and keeps unknown ones", () => {
    expect(eventRowView(entry({ flow: "teacher_review" })).flowLabel).toBe("teacher");
    expect(eventRowView(entry({ flow: "other" })).flowLabel).toBe("other");
  });

  it("shows done/total when a total is known, else the type", () => {
    expect(eventRowView(entry({ done: 2, total: 5 })).progress).toBe("2/5");
    expect(eventRowView(entry({ total: 5 })).progress).toBe("0/5");
    expect(eventRowView(entry({})).progress).toBe("progress");
  });

  it("marks errors and falls back to the type for the message", () => {
    expect(eventRowView(entry({ type: "error" })).messageClass).toBe("text-destructive");
    expect(eventRowView(entry({})).message).toBe("progress");
    expect(eventRowView(entry({ message: "hi" })).message).toBe("hi");
  });
});

describe("connectionView", () => {
  it("pulses while streaming", () => {
    expect(connectionView(true).label).toBe("Streaming");
    expect(connectionView(false).label).toBe("Connecting…");
  });
});
