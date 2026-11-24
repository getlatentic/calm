import type { ProbeOrigin, ThoughtState } from "@calm/attention";

import { ChoiceDialog } from "./ChoiceDialog";

const THOUGHTS = [
  { value: "task_related", label: "About this note", detail: "What I was reading or working on." },
  { value: "task_unrelated", label: "Something unrelated", detail: "Anything else." },
  { value: "unsure", label: "I am not sure" },
] as const;

/** The neutral question about what the learner was just thinking. A random check and a check-in ask it the same way. */
export function ThoughtProbeDialog({ origin, onSubmit, onSkip }: { origin: ProbeOrigin; onSubmit: (state: ThoughtState) => void; onSkip: () => void }) {
  return (
    <ChoiceDialog
      testId="thought-probe"
      title="What were you just thinking about?"
      description={
        origin === "detector_triggered"
          ? "Just before this prompt, were you thinking about this note, something unrelated, or are you unsure?"
          : "This is a quick, neutral check to help us be aware of your focus."
      }
      choices={THOUGHTS}
      submitLabel="Submit"
      onSubmit={onSubmit}
      onSkip={onSkip}
    />
  );
}

const AWARENESS = [
  { value: "yes", label: "Yes", detail: "I had already noticed." },
  { value: "no", label: "No", detail: "I only noticed when asked." },
] as const;

/** Asks whether the learner had noticed their thoughts drifting before they were asked. */
export function AwarenessDialog({ onSubmit }: { onSubmit: (priorAwareness: boolean) => void }) {
  return (
    <ChoiceDialog
      testId="awareness-probe"
      title="Had you already noticed your thoughts drifting?"
      description="There is no right answer. This helps the support fit you."
      choices={AWARENESS}
      submitLabel="Continue"
      onSubmit={(value) => onSubmit(value === "yes")}
    />
  );
}
