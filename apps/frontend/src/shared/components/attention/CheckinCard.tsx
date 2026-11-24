import { Button } from "@/shared/components/ui/button";

import { DockCard } from "./DockCard";

/**
 * The optional, neutral check-in. It claims nothing about attention: it asks whether the learner
 * wants to check how they are following the note, and they can say not now.
 */
export function CheckinCard({ onChoose }: { onChoose: (choice: "check_in" | "continue_learning") => void }) {
  return (
    <DockCard
      testId="checkin-card"
      label="Optional check-in"
      title="Would you like to check how you are following this section?"
      description="It takes a few seconds and is optional."
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={() => onChoose("continue_learning")}>
            Not now
          </Button>
          <Button size="sm" onClick={() => onChoose("check_in")}>
            Check in
          </Button>
        </>
      }
    />
  );
}
