import type { ChatPhase } from "./chatPhase";

/** Why the approved plan comes first: the material is made from it, for this lesson when known. */
export function needsPlanNote(noun: string, label: string, lessonTitle: string | null): string {
  const verb = label.endsWith("s") ? "use" : "uses";
  const forLesson = lessonTitle ? ` for ${lessonTitle}` : "";
  return `The ${noun} ${verb} the approved lesson plan${forLesson}.`;
}

/** The agent's first words about a material, before the lesson's title. */
export function materialIntroLead(phase: ChatPhase, noun: string): string {
  return phase === "done" ? `This is the ${noun} for ` : `I'll make the ${noun} for `;
}

/** The agent's first words about the plan, before the lesson's title. */
export function planIntroLead(phase: ChatPhase): string {
  return phase === "done" ? "This is the plan for " : "I'll plan ";
}

/** What she asked when the chat did not keep her own words. */
export function askedFallback(asked: string | null, standIn: string): string {
  return asked ?? standIn;
}
