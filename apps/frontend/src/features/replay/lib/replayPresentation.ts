import { ReplayEvent, ReplaySession, ReplaySpeed } from "../types";

const KIND_LABELS: Record<string, string> = {
  lesson_plan: "Lesson plan",
  lesson_plan_revision: "Lesson-plan revision",
  diagnostic: "Diagnostic (MCQ)",
  personalise_section: "Personalisation",
  student_pack: "Student pack",
  study_pack_base: "Class base pack",
  study_pack_revision: "Pack revision",
  experiment_condition: "Experiment condition",
  lm_call: "LM call",
};

/** Human-friendly label for a recorded-call kind. */
export const kindLabel = (kind: string): string =>
  KIND_LABELS[kind] ?? kind.replace(/_/g, " ");

/** A short title for a session row, from its kinds (correlation_id is the subtitle). */
export const sessionLabel = (session: ReplaySession): string => {
  const labels = session.kinds.map(kindLabel);
  return labels.length ? labels.join(" · ") : "Generation session";
};

/** The teacher/researcher-facing prompt: the last user message sent to the model. */
export const eventPromptText = (event: ReplayEvent): string => {
  const messages = event.request?.messages;
  if (Array.isArray(messages)) {
    const user = [...messages].reverse().find((m) => (m as { role?: string })?.role === "user");
    const chosen = (user ?? messages[messages.length - 1]) as { content?: unknown } | undefined;
    if (chosen && typeof chosen.content === "string") return chosen.content;
  }
  const prompt = (event.request as { prompt?: unknown })?.prompt;
  return typeof prompt === "string" ? prompt : "";
};

/** The model's generated output for this call (or the recorded error). */
export const eventCompletionText = (event: ReplayEvent): string => {
  const completions = (event.response as { completions?: unknown })?.completions;
  if (Array.isArray(completions) && completions.length > 0) {
    const first = completions[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object") {
      const text = (first as { text?: unknown }).text;
      if (typeof text === "string") return text;
      return JSON.stringify(first, null, 2);
    }
  }
  const error = (event.response as { error?: unknown })?.error;
  if (typeof error === "string") return `⚠️ ${error}`;
  return "";
};

/** Whether this recorded call captured an error rather than a completion. */
export const eventHadError = (event: ReplayEvent): boolean =>
  typeof (event.response as { error?: unknown })?.error === "string";

/** A DSPy completion split into its `[[ ## name ## ]]` sections for readable display. */
export const parseDspySections = (text: string): { name: string; content: string }[] => {
  const parts = text.split(/\[\[ ## (.+?) ## \]\]/g);
  if (parts.length < 3) return [{ name: "output", content: text.trim() }];
  const sections: { name: string; content: string }[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const name = parts[i].trim();
    const content = (parts[i + 1] ?? "").trim();
    if (name === "completed") continue;
    if (content) sections.push({ name, content });
  }
  return sections.length ? sections : [{ name: "output", content: text.trim() }];
};

/**
 * Split a recorded completion into the model's reasoning (natural-language prose)
 * and its remaining structured output fields, so each can be rendered differently:
 * reasoning as readable text, outputs as structured values.
 */
export const eventReasoningAndOutputs = (
  event: ReplayEvent,
): { reasoning: string | null; outputs: { name: string; content: string }[] } => {
  const sections = parseDspySections(eventCompletionText(event));
  let reasoning: string | null = null;
  const outputs: { name: string; content: string }[] = [];
  sections.forEach((section) => {
    if (section.name.toLowerCase() === "reasoning") reasoning = section.content;
    else outputs.push(section);
  });
  return { reasoning, outputs };
};

/** A short duration label like "8.8s" for a recorded call, or null if not timed. */
export const durationLabel = (event: ReplayEvent): string | null =>
  event.duration_ms != null ? `${(event.duration_ms / 1000).toFixed(1)}s` : null;

const CONTEXT_KEYS = [
  "plan_version_id",
  "student_id",
  "lesson_objective_id",
  "condition_code",
  "thread_id",
  "attempt",
] as const;

/** Compact context tags worth showing on an event card. */
export const contextChips = (event: ReplayEvent): { key: string; value: string }[] =>
  CONTEXT_KEYS.flatMap((key) => {
    const value = event.context?.[key];
    return value === undefined || value === null
      ? []
      : [{ key, value: String(value) }];
  });

/** Total tokens for a call, if the usage was recorded. */
export const totalTokens = (event: ReplayEvent): number | null => {
  const usage = event.token_usage as { total_tokens?: unknown } | null;
  const total = usage?.total_tokens;
  return typeof total === "number" ? total : null;
};

/**
 * Simulated playback delay before revealing the next event — proportional to the
 * real generation time but compressed and capped, then scaled by the speed, so a
 * replay feels live without the original latency.
 */
export const playbackDelayMs = (event: ReplayEvent, speed: ReplaySpeed): number => {
  const base = Math.min(1800, 500 + (event.duration_ms ?? 800) / 8);
  return Math.max(220, Math.round(base / speed));
};
