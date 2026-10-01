import { describe, expect, it } from "vitest";

import { bubblesOf, parseChat } from "./chatState";

const state = {
  content_id: "AT-1",
  version: 2,
  review_status: "pending",
  working: false,
  waiting: 0,
  error: null,
  turns: [
    {
      turn_number: 1,
      comment: "Make it simpler.",
      highlight: { selected_text: "3/4" },
      summary: "Simplified step 1.",
    },
  ],
};

describe("parseChat", () => {
  it("reads the state a conversation_state result carries", () => {
    const parsed = parseChat({ structuredContent: state });

    expect(parsed?.version).toBe(2);
    expect(parsed?.turns[0]).toMatchObject({ comment: "Make it simpler.", summary: "Simplified step 1." });
  });

  it("reads anything else as no state", () => {
    expect(parseChat({})).toBeNull();
    expect(parseChat({ structuredContent: { version: "2" } })).toBeNull();
  });
});

describe("bubblesOf", () => {
  it("draws each turn as the comment and the answer, with the text pointed at", () => {
    const lines = bubblesOf(parseChat({ structuredContent: state }), []);

    expect(lines.map((line) => [line.from, line.text])).toEqual([
      ["teacher", "Make it simpler."],
      ["agent", "Simplified step 1."],
    ]);
    expect(lines[0].pointed).toBe("3/4");
  });

  it("shows a comment sent and not yet answered, and the agent working with others waiting", () => {
    const working = parseChat({ structuredContent: { ...state, turns: [], working: true, waiting: 3 } });

    const lines = bubblesOf(working, ["Clearer, please."]);

    expect(lines.map((line) => [line.from, line.text])).toEqual([
      ["teacher", "Clearer, please."],
      ["status", "The agent is working. 2 more waiting."],
    ]);
  });

  it("shows the last failure, and a turn without a summary as done", () => {
    const failed = parseChat({
      structuredContent: { ...state, error: "the agent stopped", turns: [{ ...state.turns[0], summary: null }] },
    });

    const lines = bubblesOf(failed, []);

    expect(lines.at(-1)).toMatchObject({ from: "error", text: "the agent stopped" });
    expect(lines[1].text).toBe("Done.");
  });
});
