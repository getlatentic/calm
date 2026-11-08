import { describe, expect, it } from "vitest";

import { engineStep, stepFailed, stepLabel, toolLabel } from "./engineSteps";
import { ReplayEvent } from "./types";

const event = (response: Record<string, unknown>): ReplayEvent => ({
  id: "1",
  seq: 1,
  kind: "engine_content",
  model: "m",
  correlation_id: "DR-1",
  context: {},
  request: { harness: "opencode" },
  response,
  duration_ms: 1000,
  token_usage: null,
  created_at: "2026-11-07T18:00:00Z",
});

const parts = [
  { type: "step-start" },
  { type: "text", text: "Step 0 is stored." },
  {
    type: "tool",
    tool: "engine_add_part",
    state: { status: "error", input: { part: { slides: [] } }, error: "slide 2 needs notes" },
  },
  {
    type: "tool",
    tool: "engine_read_draft",
    state: { status: "completed", input: {}, output: "ok" },
  },
  { type: "step-finish" },
];

describe("engineStep", () => {
  it("reads what the agent said and each tool it called", () => {
    const step = engineStep(event({ parts }));
    expect(step?.said).toBe("Step 0 is stored.");
    expect(step?.tools).toEqual([
      {
        name: "engine_add_part",
        status: "error",
        input: JSON.stringify({ part: { slides: [] } }, null, 2),
        result: "slide 2 needs notes",
      },
      { name: "engine_read_draft", status: "completed", input: "{}", result: "ok" },
    ]);
  });

  it("leaves a call of another kind to the usual view", () => {
    expect(engineStep(event({ completions: ["x"] }))).toBeNull();
  });
});

describe("step wording", () => {
  it("names a step by its tools, and a step with none a reply", () => {
    const step = engineStep(event({ parts }));
    expect(step && stepLabel(step)).toBe("add part, read draft");
    expect(stepLabel({ said: "hi", tools: [] })).toBe("reply");
    expect(toolLabel("engine_add_part")).toBe("add part");
  });

  it("flags a step whose tool failed", () => {
    const step = engineStep(event({ parts }));
    expect(step && stepFailed(step)).toBe(true);
    expect(stepFailed({ said: "", tools: [] })).toBe(false);
  });
});
