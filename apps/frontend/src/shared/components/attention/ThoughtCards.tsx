import type { ProbeOrigin, ThoughtState } from "@calm/attention";

import { probeDescription } from "./attentionCopy";
import { ChoiceCard } from "./ChoiceCard";

const THOUGHTS = [
  { value: "task_related", label: "About this note", detail: "What I was reading or working on." },
  { value: "task_unrelated", label: "Something unrelated", detail: "Anything else." },
  { value: "unsure", label: "I am not sure" },
] as const;

/** The neutral question about what the learner was just thinking. A random check and a check-in ask it the same way. */
export function ThoughtProbeCard({
  origin,
  onSubmit,
  onSkip,
}: {
  onSkip: () => void;
  onSubmit: (state: ThoughtState) => void;
  origin: ProbeOrigin;
}) {
  const question = {
    testId: "thought-probe",
    title: "What were you just thinking about?",
    description: probeDescription(origin),
    choices: THOUGHTS,
    submitLabel: "Submit",
  };
  return <ChoiceCard question={question} onSkip={onSkip} onSubmit={onSubmit} />;
}

const AWARENESS = [
  { value: "yes", label: "Yes", detail: "I had already noticed." },
  { value: "no", label: "No", detail: "I only noticed when asked." },
] as const;

const AWARENESS_QUESTION = {
  testId: "awareness-probe",
  title: "Had you already noticed your thoughts drifting?",
  description: "There is no right answer. This helps the support fit you.",
  choices: AWARENESS,
  submitLabel: "Continue",
};

/** Asks whether the learner had noticed their thoughts drifting before they were asked. */
export function AwarenessCard({ onSubmit }: { onSubmit: (priorAwareness: boolean) => void }) {
  const submit = (value: "no" | "yes") => onSubmit(value === "yes");
  return <ChoiceCard question={AWARENESS_QUESTION} onSubmit={submit} />;
}
