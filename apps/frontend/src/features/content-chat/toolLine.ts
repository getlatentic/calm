import type { Line } from "./transcript";

type Tool = Extract<Line, { from: "tool" }>;

const VERBS: Record<string, string> = {
  add_part: "Wrote",
  revise_part: "Revised",
};

const FIXED: Record<string, string> = {
  start_draft: "Opened a draft",
  read_draft: "Read the draft back",
  locate_text: "Looked for the selected text",
  submit_draft: "Saved the draft",
  read_lesson: "Read the lesson",
  list_content_types: "Looked up what can be made",
  check_parts: "Had the parts checked",
  check_lesson_plan: "Checked the lesson plan",
  set_todo: "Noted what is left to do",
};

/** A part of a lesson plan, said as a person would: the lesson's own, or an objective's. */
function partOf(unit: string | undefined): string {
  if (!unit) {
    return "a part";
  }
  if (unit === "lesson") {
    return "the lesson's own part";
  }
  const objective = /-po(\d+)$/.exec(unit);
  return objective ? `objective ${Number(objective[1])}'s part` : `part ${unit}`;
}

/** What a tool call says to a person: what the agent did, and to what. */
export function toolLine(line: Tool): string {
  const verb = VERBS[line.tool];
  if (verb) {
    return `${verb} ${partOf(line.unit)}`;
  }
  if (line.tool === "skill") {
    return line.detail ? `Loaded the skill \u201c${line.detail}\u201d` : "Loaded a skill";
  }
  if (line.tool === "read") {
    return line.detail ? `Read ${line.detail}` : "Read a file";
  }
  return FIXED[line.tool] ?? line.tool;
}

const RUNNING: Record<string, string> = {
  start_draft: "Opening a draft",
  read_draft: "Reading the draft back",
  locate_text: "Looking for the selected text",
  submit_draft: "Saving the draft",
  read_lesson: "Reading the lesson",
  list_content_types: "Looking up what can be made",
  check_parts: "Having the parts checked",
  check_lesson_plan: "Checking the lesson plan",
  set_todo: "Noting what is left to do",
  skill: "Loading a skill",
  read: "Reading a file",
};

const RUNNING_ON_PART: Record<string, string> = { add_part: "Writing", revise_part: "Revising" };

/** What a tool says to a person while it runs; a part-writing tool names the part. */
export function runningLine(tool: string, unit?: string): string {
  const verb = RUNNING_ON_PART[tool];
  return verb ? `${verb} ${partOf(unit)}` : (RUNNING[tool] ?? tool);
}
