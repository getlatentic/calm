import type { ServerEvent } from "./sse";

/** A material attached to a message, at one version. */
type Attached = { contentId: string; version: number };

/** One line of a chat as it is drawn. */
export type Line =
  | {
      /** The materials she attached, each at the version she meant. */
      attached?: Attached[];
      from: "teacher";
      id: string;
      pointed?: string;
      text: string;
    }
  | {
      detail?: string;
      failed: boolean;
      from: "tool";
      id: string;
      /** What the call found, in a line. */
      observed?: string;
      /** What the agent thought just before the call: why it made it. */
      said?: string;
      tool: string;
      unit?: string;
    }
  | { from: "agent"; id: string; minor?: boolean; text: string }
  | { from: "error"; id: string; text: string }
  | {
      from: "note";
      id: string;
      /** The turn saved its work. */
      saved?: boolean;
      text: string;
    }
  | { from: "thinking"; id: string; text: string }
  | {
      from: "view";
      id: string;
      input: Record<string, unknown>;
      tool: string;
      version: null | number;
    };

/** A chat as the events so far make it. */
export type Transcript = {
  /** The last kept event seen: where to resume from after a lost connection. */
  lastSeq: number;
  lines: Line[];
  /** The agent's text so far, before it is a line. */
  partial: null | { partId: string; text: string };
  /** How many lines are the chat's past, sent before the page was caught up; null until then. */
  pastLines: null | number;
  /** The version the content last reached in this chat. */
  version: null | number;
  /** The agent is busy with a message. */
  working: boolean;
  /** The tool the agent has just started, and the part it works on, while it runs. */
  workingOn: null | WorkingOn;
  /** The agent has spoken since its last tool call, so the turn's summary adds nothing. */
  wrote: boolean;
};

export type WorkingOn = { tool: string; unit: string | undefined };

export const empty: Transcript = {
  lines: [],
  pastLines: null,
  lastSeq: 0,
  partial: null,
  working: false,
  workingOn: null,
  wrote: false,
  version: null,
};

const text = (value: unknown): string => (typeof value === "string" ? value : "");

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/** The agent's own way of returning a structured answer: not something a person reads. */
const HIDDEN_TOOLS = new Set(["StructuredOutput"]);

type Handler = (state: Transcript, id: string, data: Record<string, unknown>) => Transcript;

const whole = (value: unknown): null | number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;

/** The materials a message attached, from the `attached` of its highlight. */
function attachedIn(value: unknown): Attached[] {
  return (Array.isArray(value) ? value : []).flatMap((item) => {
    const given = record(item);
    const version = whole(given.version);
    return text(given.content_id) && version !== null ? [{ contentId: text(given.content_id), version }] : [];
  });
}

const onUserMessage: Handler = (state, id, data) => {
  const pointed = text(record(data.highlight).selected_text) || undefined;
  const attached = attachedIn(record(data.highlight).attached);
  const line: Line = {
    id,
    from: "teacher",
    text: text(data.text),
    pointed,
    ...(attached.length > 0 ? { attached } : {}),
  };
  return { ...state, lines: [...state.lines, line], working: true, wrote: false };
};

const onPartial: Handler = (state, _id, data) => ({
  ...state,
  working: true,
  partial: { partId: text(data.part_id), text: text(data.text) },
});

const onAgentText: Handler = (state, id, data) => {
  const same = state.partial?.partId === text(data.part_id);
  const line: Line = { id, from: "agent", text: text(data.text) };
  return { ...state, lines: [...state.lines, line], partial: same ? null : state.partial, wrote: true };
};

const onThinking: Handler = (state, id, data) => {
  const line: Line = { id, from: "thinking", text: text(data.text) };
  return { ...state, lines: [...state.lines, line], working: true };
};

const onWorkingOn: Handler = (state, _id, data) => ({
  ...state,
  working: true,
  workingOn: { tool: text(data.tool), unit: text(data.unit_id) || undefined },
});

/**
 * The lines without the thoughts the agent had just before a tool call, and what they said: they
 * are why it made the call, and the call's step holds them. What the agent said to the teacher
 * stays where it was written.
 */
function takeSaid(lines: readonly Line[]): { kept: Line[]; said: string } {
  let start = lines.length;
  while (start > 0 && lines[start - 1].from === "thinking") {
    start -= 1;
  }
  const said = lines
    .slice(start)
    .map((line) => ("text" in line ? line.text : ""))
    .filter(Boolean)
    .join("\n\n");
  return { kept: lines.slice(0, start), said };
}

const onTool: Handler = (state, id, data) => {
  const { kept, said } = takeSaid(state.lines);
  const line: Line = {
    id,
    from: "tool",
    tool: text(data.tool),
    unit: text(data.unit_id) || undefined,
    detail: text(data.detail) || undefined,
    observed: text(data.observed) || undefined,
    said: said || undefined,
    failed: data.status === "error",
  };
  return { ...state, lines: [...kept, line], workingOn: null, wrote: false };
};

const onStatus: Handler = (state, _id, data) =>
  data.working === true ? { ...state, working: true } : { ...state, working: false, workingOn: null };

const idle = { working: false, workingOn: null, partial: null } as const;

/**
 * The lines with the agent's text in the turn just ended muted but for its last: the rest is the
 * agent working things out, and the last is what it tells the teacher.
 */
function mutedBeforeTheLast(lines: readonly Line[]): Line[] {
  const turn = lines.map((line) => line.from).lastIndexOf("teacher") + 1;
  const last = lines.map((line) => line.from).lastIndexOf("agent");
  return lines.map((line, index) =>
    index >= turn && index < last && line.from === "agent" ? { ...line, minor: true } : line,
  );
}

const onTurnStopped: Handler = (state, id) => {
  const line: Line = { id, from: "note", text: "Stopped. Nothing was saved." };
  return { ...state, lines: [...mutedBeforeTheLast(state.lines), line], wrote: false, ...idle };
};

const onTurnFailed: Handler = (state, id, data) => {
  const line: Line = { id, from: "error", text: text(data.error) || "The turn failed." };
  return { ...state, lines: [...state.lines, line], ...idle };
};

const onView: Handler = (state, id, data) => {
  const line: Line = {
    id,
    from: "view",
    tool: text(data.tool),
    input: record(data.input),
    // A view of a version the chat made says which; otherwise the one the content reached.
    version: whole(record(data.input).version) ?? state.version,
  };
  return { ...state, lines: [...state.lines, line] };
};

function savedNote(changed: boolean, version: null | number): string {
  if (!changed) {
    return "No change was made.";
  }
  return version === null ? "Saved." : `Saved as version ${version}.`;
}

/** A turn that changed nothing and showed a page, such as the version picker: the page is its answer. */
function answeredByPage(state: Transcript, data: Record<string, unknown>): boolean {
  const turn = state.lines.map((line) => line.from).lastIndexOf("teacher") + 1;
  return data.changed === false && state.lines.slice(turn).some((line) => line.from === "view");
}

function finished(state: Transcript, id: string, data: Record<string, unknown>): Transcript {
  if (answeredByPage(state, data)) {
    return { ...state, lines: mutedBeforeTheLast(state.lines), wrote: false, ...idle };
  }
  const spoken = [...state.lines];
  if (!state.wrote && text(data.summary)) {
    spoken.push({ id: `${id}s`, from: "agent", text: text(data.summary) });
  }
  const lines = mutedBeforeTheLast(spoken);
  const version = typeof data.version === "number" ? data.version : state.version;
  const saved = data.changed !== false;
  lines.push({ id, from: "note", text: savedNote(saved, version), saved });
  return { ...state, lines, version, wrote: false, ...idle };
}

/** The page has the chat's past; a later catch-up, after a lost connection, keeps the first. */
const onCaughtUp: Handler = (state) => (state.pastLines === null ? { ...state, pastLines: state.lines.length } : state);

/** How each kind of event changes the transcript; a kind not here changes nothing. */
const HANDLERS = new Map<string, Handler>([
  ["user_message", onUserMessage],
  ["partial", onPartial],
  ["agent_text", onAgentText],
  ["thinking", onThinking],
  ["working_on", onWorkingOn],
  ["tool", onTool],
  ["status", onStatus],
  ["turn_done", (state, id, data) => finished(state, id, data)],
  ["turn_stopped", onTurnStopped],
  ["turn_failed", onTurnFailed],
  ["view", onView],
  ["caught_up", onCaughtUp],
]);

const isHiddenCall = (event: ServerEvent): boolean =>
  (event.kind === "tool" || event.kind === "working_on") && HIDDEN_TOOLS.has(text(event.data.tool));

/** The transcript after one more event; a kept event already seen is ignored. */
export function reduce(state: Transcript, event: ServerEvent): Transcript {
  if (event.seq !== null && event.seq <= state.lastSeq) {
    return state;
  }
  const next = event.seq === null ? state : { ...state, lastSeq: event.seq };
  const id = event.seq === null ? `l${state.lines.length}` : `e${event.seq}`;
  if (isHiddenCall(event)) {
    return next;
  }
  const handler = HANDLERS.get(event.kind);
  return handler ? handler(next, id, event.data) : next;
}

/** The transcript of a chat made of these events, in order. */
export const transcriptOf = (events: readonly ServerEvent[]): Transcript => events.reduce(reduce, empty);
