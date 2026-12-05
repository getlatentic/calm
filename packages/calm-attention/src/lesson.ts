import type { ActionKind, ApprovedAction } from "./catalog";

/**
 * What a lesson tells the agent about itself: its sections and the approved actions the agent may
 * recommend. The agent recommends only actions listed here, and only from an approved lesson.
 */
type LessonSection = {
  id: string;
  minutes: number;
  title: string;
};

type PracticeItemRef = {
  id: string;
  objectiveId: string;
  sectionId: string;
};

export type LessonManifest = {
  actions: ApprovedAction[];
  approved: true;
  approvedMaterialVersion: string;
  lessonId: string;
  objective: { id: string; text: string };
  practice: PracticeItemRef[];
  sections: LessonSection[];
  title: string;
};

const ACTION_KINDS: readonly ActionKind[] = [
  "reread",
  "worked_example",
  "practice",
  "hint",
  "recap",
  "extension",
  "noticing_support",
];

function fail(message: string): never {
  throw new Error(`lesson manifest: ${message}`);
}

function text(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    fail(`${field} must be a non-empty string`);
  }
  return value;
}

/** A id written as text or as a number, as text; anything else is not an id. */
function idText(value: unknown): null | string {
  return typeof value === "string" || typeof value === "number" ? String(value) : null;
}

function record(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${field} must be an object`);
  }
  return value as Record<string, unknown>;
}

function list(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) {
    fail(`${field} must be a list`);
  }
  return value;
}

function optionalId(value: unknown, message: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return idText(value) ?? fail(message);
}

function parseAction(raw: unknown, i: number, sectionIds: ReadonlySet<string>): ApprovedAction {
  const action = record(raw, `actions[${i}]`);
  const { kind } = action;
  if (!ACTION_KINDS.includes(kind as ActionKind)) {
    fail(`actions[${i}].kind is not a known action kind`);
  }
  const sectionId = optionalId(action.sectionId, `actions[${i}].sectionId names no section`);
  if (sectionId !== undefined && !sectionIds.has(sectionId)) {
    fail(`actions[${i}].sectionId names no section`);
  }
  const { status } = action;
  if (status !== "approved" && status !== "withdrawn") {
    fail(`actions[${i}].status must be approved or withdrawn`);
  }
  const objectiveId = optionalId(action.objectiveId, `actions[${i}].objectiveId must be a string`);
  return {
    id: text(action.id, `actions[${i}].id`),
    kind: kind as ActionKind,
    label: text(action.label, `actions[${i}].label`),
    ...(typeof action.body === "string" ? { body: action.body } : {}),
    approvedVersion: text(action.approvedVersion, `actions[${i}].approvedVersion`),
    status,
    ...(sectionId === undefined ? {} : { sectionId }),
    ...(objectiveId === undefined ? {} : { objectiveId }),
  } satisfies ApprovedAction;
}

/** Reads and checks a manifest. A lesson that is not approved is refused, not repaired. */
export function parseManifest(raw: unknown): LessonManifest {
  const m = record(raw, "manifest");
  if (m.approved !== true) {
    fail("the lesson is not approved by CALM");
  }
  const version = text(m.approvedMaterialVersion, "approvedMaterialVersion");
  const objective = record(m.objective, "objective");
  const sections = list(m.sections, "sections").map((s, i) => {
    const section = record(s, `sections[${i}]`);
    const { minutes } = section;
    if (typeof minutes !== "number" || Number.isNaN(minutes) || minutes <= 0) {
      fail(`sections[${i}].minutes must be positive`);
    }
    return { id: text(section.id, `sections[${i}].id`), title: text(section.title, `sections[${i}].title`), minutes };
  });
  if (sections.length === 0) {
    fail("a lesson needs at least one section");
  }
  const sectionIds = new Set(sections.map((s) => s.id));
  const actions = list(m.actions, "actions").map((a, i) => parseAction(a, i, sectionIds));
  const practice = list(m.practice, "practice").map((p, i) => {
    const item = record(p, `practice[${i}]`);
    const sectionId = text(item.sectionId, `practice[${i}].sectionId`);
    if (!sectionIds.has(sectionId)) {
      fail(`practice[${i}].sectionId names no section`);
    }
    return {
      id: text(item.id, `practice[${i}].id`),
      sectionId,
      objectiveId: text(item.objectiveId, `practice[${i}].objectiveId`),
    };
  });
  return {
    lessonId: text(m.lessonId, "lessonId"),
    title: text(m.title, "title"),
    objective: { id: text(objective.id, "objective.id"), text: text(objective.text, "objective.text") },
    approved: true,
    approvedMaterialVersion: version,
    sections,
    actions,
    practice,
  };
}

export function plannedDurationMs(manifest: LessonManifest): number {
  return manifest.sections.reduce((sum, s) => sum + s.minutes, 0) * 60_000;
}

export type ItemAnsweredDetail = {
  confidence: "not_very" | "somewhat" | "very" | null;
  correct: boolean;
  itemId: string;
  responseMs: number;
};
