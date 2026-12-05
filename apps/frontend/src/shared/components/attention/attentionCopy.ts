import type { ProbeOrigin, SupportOption } from "@calm/attention";

const MS_PER_MINUTE = 60_000;

/** What the break offer says, with the learner's chosen time rounded to whole minutes (at least one). */
export function breakDescription(afterMs: number): string {
  const minutes = Math.max(1, Math.round(afterMs / MS_PER_MINUTE));
  const unit = minutes === 1 ? "minute" : "minutes";
  return `You asked for a break about ${minutes} ${unit} into a note. Taking one pauses the camera until you resume.`;
}

/** The session summary's line about what the learner chose to do. */
export function actionsLine(actionsChosen: readonly string[]): string {
  if (actionsChosen.length === 0) {
    return "You carried on with the note.";
  }
  return `Actions you chose: ${actionsChosen.join(", ")}.`;
}

/** A check-in the detector triggered says when it asks; a random check stays neutral. */
export function probeDescription(origin: ProbeOrigin): string {
  if (origin === "detector_triggered") {
    return "Just before this prompt, were you thinking about this note, something unrelated, or are you unsure?";
  }
  return "This is a quick, neutral check to help us be aware of your focus.";
}

export const supportOptionKey = (option: SupportOption) => `${option.support}-${option.actionId ?? "none"}`;
