import { Button } from "@/shared/components/ui/button";

import { ChoiceCard } from "./ChoiceCard";
import { DockCard } from "./DockCard";

const HELPED = [
  { value: "yes", label: "Yes" },
  { value: "somewhat", label: "A little" },
  { value: "no", label: "No" },
] as const;

/** Asks, once, whether the support the learner chose helped, so later suggestions fit them. */
export function ReflectionCard({ summary, onSubmit }: { summary: string; onSubmit: (helped: "yes" | "somewhat" | "no") => void }) {
  return <ChoiceCard testId="reflection" title="Did that help?" description={summary} choices={HELPED} submitLabel="Save" onSubmit={onSubmit} />;
}

/** The short pause the noticing support asks for. The learner says when they have taken it. */
export function NoticingCard({ label, body, onDone }: { label: string; body: string; onDone: () => void }) {
  return (
    <DockCard testId="noticing" title={label} description={body} actions={<Button size="sm" onClick={onDone}>I am ready to carry on</Button>} />
  );
}

/** The break the learner asked to be offered about this far into a note. Taking it pauses the camera. */
export function BreakCard({ afterMs, onChoose }: { afterMs: number; onChoose: (choice: "take_break" | "keep_going") => void }) {
  const minutes = Math.max(1, Math.round(afterMs / 60_000));
  return (
    <DockCard
      testId="break-offer"
      title="Time for a short break?"
      description={`You asked for a break about ${minutes} ${minutes === 1 ? "minute" : "minutes"} into a note. Taking one pauses the camera until you resume.`}
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={() => onChoose("keep_going")}>
            Keep going
          </Button>
          <Button size="sm" onClick={() => onChoose("take_break")}>
            Take a short break
          </Button>
        </>
      }
    />
  );
}
