import type { ApprovedAction, LessonManifest } from "@calm/attention";
import type { ContentBlock, ReviewNoteSection } from "@calm/react";

import { assertNever } from "@/shared/lib/assertNever";
import { firstText } from "@/shared/lib/firstText";

/** What the agent needs of a note: which note and lesson it is, its name, and its sections. */
export type AgentNote = {
  artefact_id: string;
  plan_version_id: string;
  steps: ReviewNoteSection[];
  subtopic?: null | string;
  topic?: null | string;
};

const WORDS_PER_MINUTE = 120;
const NOTICING_BODY =
  "Take a slow breath. Notice where your attention is right now: on the page, or somewhere else. There is no right answer. When you are ready, carry on from where you were.";

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

function blockWords(block: ContentBlock): number {
  switch (block.type) {
    case "explanation":
      return wordCount(block.content);
    case "practice":
      return wordCount(block.question);
    case "visual":
      return 0;
    case "worked_example":
      return wordCount(block.problem) + block.steps.reduce((sum, step) => sum + wordCount(step.content), 0);
    default:
      return assertNever(block);
  }
}

/** Minutes a section takes to read: its words at reading pace, and a minute for each practice question. */
export function sectionMinutes(blocks: readonly ContentBlock[]): number {
  const words = blocks.reduce((sum, block) => sum + blockWords(block), 0);
  const practice = blocks.filter((block) => block.type === "practice").length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE) + practice);
}

type ActionBase = { approvedVersion: string; objectiveId: string; status: "approved" };
type ManifestSection = LessonManifest["sections"][number];

function firstStepWith(note: AgentNote, type: ContentBlock["type"]) {
  return note.steps.find((step) => step.blocks.some((block) => block.type === type));
}

function approvedActions(note: AgentNote, sections: readonly ManifestSection[], base: ActionBase): ApprovedAction[] {
  const actions: ApprovedAction[] = sections.map((section) => ({
    ...base,
    id: `reread-${section.id}`,
    kind: "reread",
    label: `Reread “${section.title}”`,
    sectionId: section.id,
  }));
  const example = firstStepWith(note, "worked_example");
  const practice = firstStepWith(note, "practice");
  if (example !== undefined) {
    actions.push({
      ...base,
      id: "worked-example",
      kind: "worked_example",
      label: "A worked example",
      sectionId: example.step_id,
    });
  }
  if (practice !== undefined) {
    actions.push({
      ...base,
      id: "practice",
      kind: "practice",
      label: "A practice question",
      sectionId: practice.step_id,
    });
  }
  actions.push({
    ...base,
    id: "noticing",
    kind: "noticing_support",
    label: "Notice where your attention goes",
    body: NOTICING_BODY,
  });
  return actions;
}

function practiceItems(note: AgentNote, objectiveId: string): LessonManifest["practice"] {
  return note.steps.flatMap((step) =>
    step.blocks.flatMap((block) =>
      block.type === "practice" && block.id !== undefined
        ? [{ id: block.id, sectionId: step.step_id, objectiveId }]
        : [],
    ),
  );
}

/**
 * The note as the agent sees it: its sections, and the only supports it may offer, each pointing
 * into the note itself (a reread of a section, its first worked example, its first practice) plus
 * the noticing pause. The note is the approved material, so nothing outside it is ever recommended.
 */
export function noteToManifest(note: AgentNote): LessonManifest {
  const version = note.artefact_id;
  const objectiveId = note.plan_version_id;
  const title = firstText(note.subtopic, note.topic) ?? "Revision note";
  const sections = note.steps.map((step, index) => ({
    id: step.step_id,
    title: step.title ?? `Section ${index + 1}`,
    minutes: sectionMinutes(step.blocks),
  }));
  const base = { approvedVersion: version, status: "approved" as const, objectiveId };

  return {
    lessonId: note.artefact_id,
    title,
    objective: { id: objectiveId, text: title },
    approved: true,
    approvedMaterialVersion: version,
    sections,
    actions: approvedActions(note, sections, base),
    practice: practiceItems(note, objectiveId),
  };
}
