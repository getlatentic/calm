import { Button } from "@/shared/components/ui/button";

import { DockCard } from "./DockCard";

/**
 * The optional, neutral check-in. It claims nothing about attention: it asks whether the learner
 * wants to check how they are following the note, and they can say not now.
 */
export function CheckinCard({ onChoose }: { onChoose: (choice: "check_in" | "continue_learning") => void }) {
  return (
    <DockCard
      actions={
        <>
          <Button size="sm" variant="ghost" onClick={() => onChoose("continue_learning")}>
            Not now
          </Button>
          <Button size="sm" onClick={() => onChoose("check_in")}>
            Check in
          </Button>
        </>
      }
      description="It takes a few seconds and is optional."
      label="Optional check-in"
      testId="checkin-card"
      title="Would you like to check how you are following this section?"
    />
  );
}
