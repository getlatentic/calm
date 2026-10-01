/** One turn of a conversation about content, as `conversation_state` reports it. */
export type ChatTurn = {
  turn_number: number;
  comment: string;
  highlight: { selected_text?: string; path?: string; unit_id?: string } | null;
  summary: string | null;
};

/** Where the conversation stands: the agent's work, and the turns so far. */
export type ChatState = {
  content_id: string;
  version: number;
  review_status: string;
  working: boolean;
  waiting: number;
  error: string | null;
  turns: ChatTurn[];
};

/** One line of the chat as it is drawn. */
export type Bubble = {
  id: string;
  from: "teacher" | "agent" | "status" | "error";
  text: string;
  /** The text the teacher pointed at, when they did. */
  pointed?: string;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** The state a `conversation_state` result carries; null when the result is not one. */
export function parseChat(result: { structuredContent?: unknown }): ChatState | null {
  const state = result.structuredContent;
  if (!isObject(state) || !Array.isArray(state.turns) || typeof state.version !== "number") {
    return null;
  }
  return {
    content_id: String(state.content_id),
    version: state.version,
    review_status: String(state.review_status),
    working: state.working === true,
    waiting: typeof state.waiting === "number" ? state.waiting : 0,
    error: typeof state.error === "string" ? state.error : null,
    turns: state.turns.filter(isObject).map((turn) => ({
      turn_number: Number(turn.turn_number),
      comment: String(turn.comment ?? ""),
      highlight: isObject(turn.highlight) ? (turn.highlight as ChatTurn["highlight"]) : null,
      summary: typeof turn.summary === "string" ? turn.summary : null,
    })),
  };
}

/**
 * The chat as lines, oldest first: each turn as the teacher's comment and the agent's answer,
 * then what has been sent and not answered, then the agent's work and the last failure.
 * `unanswered` are comments sent whose turn has not arrived.
 */
export function bubblesOf(state: ChatState | null, unanswered: readonly string[]): Bubble[] {
  const lines: Bubble[] = [];
  for (const turn of state?.turns ?? []) {
    lines.push({
      id: `t${turn.turn_number}`,
      from: "teacher",
      text: turn.comment,
      pointed: turn.highlight?.selected_text,
    });
    lines.push({ id: `a${turn.turn_number}`, from: "agent", text: turn.summary ?? "Done." });
  }
  unanswered.forEach((text, index) =>
    lines.push({ id: `u${index}`, from: "teacher", text })
  );
  if (state?.working) {
    const more = state.waiting > 1 ? ` ${state.waiting - 1} more waiting.` : "";
    lines.push({ id: "working", from: "status", text: `The agent is working.${more}` });
  }
  if (state?.error) lines.push({ id: "error", from: "error", text: state.error });
  return lines;
}
