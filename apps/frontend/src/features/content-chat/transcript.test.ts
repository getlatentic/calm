import { describe, expect, it } from "vitest";

import type { ServerEvent } from "./sse";

import { reduce, transcriptOf } from "./transcript";

const kept = (seq: number, kind: string, data: Record<string, unknown>): ServerEvent => ({
  seq,
  kind,
  data,
});
const live = (kind: string, data: Record<string, unknown>): ServerEvent => ({
  seq: null,
  kind,
  data,
});

describe("transcript", () => {
  it("leaves out the agent's structured-answer tool, which is not something a person reads", () => {
    const state = transcriptOf([
      kept(1, "working_on", { tool: "StructuredOutput" }),
      kept(2, "tool", { tool: "StructuredOutput", status: "completed" }),
      kept(3, "tool", { tool: "read_draft", status: "completed" }),
    ]);

    expect(state.workingOn).toBeNull();
    expect(state.lines.map((line) => line.from === "tool" && line.tool)).toEqual(["read_draft"]);
    expect(state.lastSeq).toBe(3);
  });

  it("draws a turn as the message, what the agent did, what it said, and what was saved", () => {
    const state = transcriptOf([
      kept(1, "user_message", {
        text: "Simpler.",
        highlight: { selected_text: "3/4" },
      }),
      kept(2, "tool", {
        tool: "revise_part",
        status: "completed",
        unit_id: "s2",
      }),
      kept(3, "agent_text", { part_id: "p1", text: "Simplified step 2." }),
      kept(4, "turn_done", {
        summary: "Simplified step 2.",
        changed: true,
        version: 3,
      }),
    ]);

    expect(state.lines.map((l) => l.from)).toEqual(["teacher", "tool", "agent", "note"]);
    expect(state.lines[0]).toMatchObject({ pointed: "3/4" });
    expect(state.lines[1]).toMatchObject({
      tool: "revise_part",
      unit: "s2",
      failed: false,
    });
    expect(state.lines[3]).toMatchObject({ text: "Saved as version 3." });
    expect(state.working).toBe(false);
    expect(state.lastSeq).toBe(4);
  });

  it("shows the agent's text as it grows, and replaces it with the finished line", () => {
    let state = transcriptOf([kept(1, "user_message", { text: "Go." })]);
    state = reduce(state, live("partial", { part_id: "p1", text: "Simpl" }));
    state = reduce(state, live("partial", { part_id: "p1", text: "Simplified" }));

    expect(state.partial).toEqual({ partId: "p1", text: "Simplified" });
    expect(state.working).toBe(true);

    state = reduce(state, kept(2, "agent_text", { part_id: "p1", text: "Simplified it." }));

    expect(state.partial).toBeNull();
    expect(state.lines.at(-1)).toMatchObject({
      from: "agent",
      text: "Simplified it.",
    });
  });

  it("mutes the agent's text in a turn but for the last, which is what it tells the teacher", () => {
    const state = transcriptOf([
      kept(1, "user_message", { text: "Go." }),
      kept(2, "agent_text", { part_id: "a", text: "Working it out." }),
      kept(3, "agent_text", { part_id: "b", text: "Done: simpler." }),
      kept(4, "turn_done", {
        summary: "Done: simpler.",
        changed: true,
        version: 2,
      }),
      kept(5, "user_message", { text: "Again." }),
      kept(6, "agent_text", { part_id: "c", text: "Thinking." }),
    ]);

    const agents = state.lines.flatMap((line) => (line.from === "agent" ? [line.minor] : []));
    expect(agents).toEqual([true, undefined, undefined]);
  });

  it("holds what the agent thought before a tool call in that call's step, and leaves what it said on screen", () => {
    const state = transcriptOf([
      kept(1, "thinking", { part_id: "r", text: "Plan the parts." }),
      kept(2, "thinking", { part_id: "s", text: "Read the guidance first." }),
      kept(3, "tool", { tool: "read", status: "completed" }),
    ]);

    expect(state.lines.map((line) => line.from)).toEqual(["tool"]);
    expect(state.lines[0]).toMatchObject({
      said: "Plan the parts.\n\nRead the guidance first.",
    });
  });

  it("keeps the agent's words on screen when a tool call follows them", () => {
    const state = transcriptOf([
      kept(1, "agent_text", {
        part_id: "a",
        text: "Steps 1 and 2 are written.",
      }),
      kept(2, "tool", { tool: "write", status: "completed" }),
      kept(3, "agent_text", { part_id: "b", text: "All written." }),
    ]);

    expect(state.lines.map((line) => line.from)).toEqual(["agent", "tool", "agent"]);
    expect(state.lines[0]).toMatchObject({
      text: "Steps 1 and 2 are written.",
    });
    expect(state.lines[1]).toMatchObject({ from: "tool", said: undefined });
  });

  it("adds the summary when the agent's last words came before its last tool call", () => {
    const state = transcriptOf([
      kept(1, "user_message", { text: "Go." }),
      kept(2, "agent_text", { part_id: "a", text: "I'll fix step 3." }),
      kept(3, "tool", { tool: "revise_part", status: "completed" }),
      kept(4, "turn_done", {
        summary: "Step 3 now has the example.",
        changed: true,
        version: 2,
      }),
    ]);

    const agent = state.lines.filter((line) => line.from === "agent");
    expect(agent).toHaveLength(2);
    expect(agent[0]).toMatchObject({ text: "I'll fix step 3.", minor: true });
    expect(agent[1]).toMatchObject({ text: "Step 3 now has the example." });
    expect(agent[1]).not.toHaveProperty("minor");
  });

  it("keeps a thought that no tool call follows as a line of its own", () => {
    const state = transcriptOf([
      kept(1, "tool", { tool: "read", status: "completed" }),
      kept(2, "thinking", { part_id: "r", text: "Last check." }),
    ]);

    expect(state.lines.map((line) => line.from)).toEqual(["tool", "thinking"]);
  });

  it("keeps what a tool call found on its line", () => {
    const state = transcriptOf([
      kept(1, "tool", {
        tool: "add_part",
        unit_id: "lesson",
        status: "completed",
        observed: "2 parts still to write",
      }),
    ]);

    expect(state.lines[0]).toMatchObject({
      from: "tool",
      observed: "2 parts still to write",
    });
  });

  it("ignores a kept event it has already seen, so a reconnect cannot repeat a line", () => {
    const once = transcriptOf([kept(1, "user_message", { text: "A" })]);

    const again = reduce(once, kept(1, "user_message", { text: "A" }));

    expect(again.lines).toHaveLength(1);
  });

  it("gives the summary as the agent's line only when the agent wrote no text", () => {
    const old = transcriptOf([
      kept(1, "user_message", { text: "Older." }),
      kept(2, "turn_done", { summary: "Did it.", changed: true }),
    ]);

    expect(old.lines.map((l) => l.from)).toEqual(["teacher", "agent", "note"]);
    expect(old.lines[1]).toMatchObject({ text: "Did it." });
    expect(old.lines[2]).toMatchObject({ text: "Saved." });
  });

  it("ends a turn that answered with a page and changed nothing on the page itself", () => {
    const state = transcriptOf([
      kept(1, "user_message", { text: "Change the slides" }),
      kept(2, "view", { tool: "choose_version", input: { content_id: "CNT-1" } }),
      kept(3, "turn_done", {
        summary: "This has an approved version and newer drafts. Choose the one to change.",
        changed: false,
      }),
    ]);

    expect(state.lines.map((l) => l.from)).toEqual(["teacher", "view"]);
    expect(state.working).toBe(false);
  });

  it("ends on the page when the agent worked and spoke before showing it", () => {
    const state = transcriptOf([
      kept(1, "user_message", { text: "Change the slides" }),
      kept(2, "tool", { tool: "choose_version", status: "completed" }),
      kept(3, "agent_text", { part_id: "a", text: "There are two versions." }),
      kept(4, "view", { tool: "choose_version", input: { content_id: "CNT-1" } }),
      kept(5, "turn_done", {
        summary: "This has an approved version and newer drafts. Choose the one to change.",
        changed: false,
      }),
    ]);

    expect(state.lines.map((l) => l.from)).toEqual(["teacher", "tool", "agent", "view"]);
    expect(state.lines.some((l) => l.from === "note")).toBe(false);
  });

  it("says nothing when nothing changed, and carries the version to the view that follows", () => {
    const state = transcriptOf([
      kept(1, "turn_done", { summary: "", changed: false }),
      kept(2, "turn_done", { summary: "x", changed: true, version: 4 }),
      kept(3, "view", { tool: "show_content", input: { content_id: "AT-1" } }),
    ]);

    expect(state.lines.filter((line) => line.from === "note")).toMatchObject([{ text: "Saved as version 4." }]);
    expect(state.lines.at(-1)).toMatchObject({
      from: "view",
      tool: "show_content",
      input: { content_id: "AT-1" },
      version: 4,
    });
  });

  it("shows a stopped turn as stopped, with the agent idle and its half-written text gone", () => {
    let state = transcriptOf([kept(1, "user_message", { text: "Go." })]);
    state = reduce(state, live("partial", { part_id: "p1", text: "Simpl" }));
    state = reduce(state, live("working_on", { tool: "revise_part" }));

    state = reduce(state, kept(2, "turn_stopped", {}));

    expect(state.lines.at(-1)).toMatchObject({
      from: "note",
      text: "Stopped. Nothing was saved.",
    });
    expect(state).toMatchObject({
      working: false,
      workingOn: null,
      partial: null,
    });
  });

  it("shows a failure, and a tool the agent has started and not finished", () => {
    let state = transcriptOf([kept(1, "user_message", { text: "Go." })]);
    state = reduce(state, live("working_on", { tool: "revise_part", unit_id: "jss1-po02" }));

    expect(state.workingOn).toEqual({ tool: "revise_part", unit: "jss1-po02" });

    state = reduce(state, kept(2, "turn_failed", { error: "the agent stopped" }));

    expect(state.lines.at(-1)).toMatchObject({
      from: "error",
      text: "the agent stopped",
    });
    expect(state).toMatchObject({ working: false, workingOn: null });
  });

  it("keeps the materials a message attached, each at its version", () => {
    const state = transcriptOf([
      kept(1, "user_message", {
        text: "Shorter.",
        highlight: {
          attached: [{ content_id: "AT-1", version: 3 }, { content_id: "AT-2", version: 0 }, { version: 1 }],
        },
      }),
      kept(2, "user_message", { text: "Thanks." }),
    ]);

    expect(state.lines.map((line) => line.from === "teacher" && line.attached)).toEqual([
      [{ contentId: "AT-1", version: 3 }],
      undefined,
    ]);
  });

  it("shows a view at the version it names, else at the version the content reached", () => {
    const state = transcriptOf([
      kept(1, "turn_done", { summary: "Done.", changed: true, version: 4 }),
      kept(2, "view", { tool: "show_content", input: { content_id: "AT-1", version: 2 } }),
      kept(3, "view", { tool: "show_content", input: { content_id: "AT-1" } }),
    ]);

    expect(state.lines.flatMap((line) => (line.from === "view" ? [line.version] : []))).toEqual([2, 4]);
  });

  it("marks where the chat's past ends, and keeps that mark when a lost connection catches up again", () => {
    const before = transcriptOf([kept(1, "user_message", { text: "Make slides." })]);
    expect(before.pastLines).toBeNull();

    const caughtUp = reduce(before, live("caught_up", {}));
    const later = reduce(reduce(caughtUp, kept(2, "agent_text", { text: "On it." })), live("caught_up", {}));

    expect(caughtUp.pastLines).toBe(1);
    expect(later.pastLines).toBe(1);
  });
});
