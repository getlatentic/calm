import { Button } from "@/shared/components/ui/button";

import { breakDescription } from "./attentionCopy";
import { ChoiceCard } from "./ChoiceCard";
import { DockCard } from "./DockCard";

const HELPED = [
  { value: "yes", label: "Yes" },
  { value: "somewhat", label: "A little" },
  { value: "no", label: "No" },
] as const;

/** Asks, once, whether the support the learner chose helped, so later suggestions fit them. */
export function ReflectionCard({
  summary,
  onSubmit,
}: {
  onSubmit: (helped: "no" | "somewhat" | "yes") => void;
  summary: string;
}) {
  const question = {
    testId: "reflection",
    title: "Did that help?",
    description: summary,
    choices: HELPED,
    submitLabel: "Save",
  };
  return <ChoiceCard question={question} onSubmit={onSubmit} />;
}

/** The short pause the noticing support asks for. The learner says when they have taken it. */
export function NoticingCard({ label, body, onDone }: { body: string; label: string; onDone: () => void }) {
  return (
    <DockCard
      actions={
        <Button size="sm" onClick={onDone}>
          I am ready to carry on
        </Button>
      }
      description={body}
      testId="noticing"
      title={label}
    />
  );
}

/** The break the learner asked to be offered about this far into a note. Taking it pauses the camera. */
export function BreakCard({
  afterMs,
  onChoose,
}: {
  afterMs: number;
  onChoose: (choice: "keep_going" | "take_break") => void;
}) {
  return (
    <DockCard
      actions={
        <>
          <Button size="sm" variant="ghost" onClick={() => onChoose("keep_going")}>
            Keep going
          </Button>
          <Button size="sm" onClick={() => onChoose("take_break")}>
            Take a short break
          </Button>
        </>
      }
      description={breakDescription(afterMs)}
      testId="break-offer"
      title="Time for a short break?"
    />
  );
}
