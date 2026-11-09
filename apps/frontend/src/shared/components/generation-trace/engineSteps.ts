import { ReplayEvent } from "./types";

export type EngineTool = {
  name: string;
  status: string;
  /** What the agent sent the tool, as formatted text. */
  input: string;
  /** What the tool answered, or the error it raised. */
  result: string;
};

/** One step of the content engine's agent: what it said, and the tools it called. */
export type EngineStep = {
  said: string;
  tools: EngineTool[];
};

type Part = {
  type?: string;
  text?: string;
  tool?: string;
  state?: { status?: string; input?: unknown; output?: unknown; error?: unknown };
};

const asText = (value: unknown): string => {
  if (value == null) return "";
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
};

/** The engine's step in a logged call, or null for a call of another kind (a DSPy call). */
export function engineStep(event: ReplayEvent): EngineStep | null {
  const parts = (event.response as { parts?: unknown }).parts;
  if (!Array.isArray(parts)) return null;
  const found = parts as Part[];
  const said = found
    .filter((part) => part.type === "text" && part.text)
    .map((part) => part.text)
    .join("\n\n");
  const tools = found
    .filter((part) => part.type === "tool")
    .map((part) => ({
      name: part.tool ?? "tool",
      status: part.state?.status ?? "",
      input: asText(part.state?.input),
      result: asText(part.state?.error ?? part.state?.output),
    }));
  return { said, tools };
}

/** A tool's name as a person reads it: `engine_add_part` is "add part". */
export const toolLabel = (name: string): string =>
  name.replace(/^engine_/, "").replace(/_/g, " ");

/** The row label of a step in the rail: the tools it called, else that it replied. */
export function stepLabel(step: EngineStep): string {
  const names = [...new Set(step.tools.map((tool) => toolLabel(tool.name)))];
  return names.length > 0 ? names.join(", ") : "reply";
}

export const stepFailed = (step: EngineStep): boolean =>
  step.tools.some((tool) => tool.status === "error");
