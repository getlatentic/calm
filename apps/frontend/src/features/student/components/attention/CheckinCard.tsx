import { Button } from "@/shared/components/ui/button";

/**
 * The optional, neutral check-in. It claims nothing about attention: it asks whether the learner
 * wants to check how they are following the note, and they can say not now.
 */
export function CheckinCard({ onChoose }: { onChoose: (choice: "check_in" | "continue_learning") => void }) {
  return (
    <section role="region" aria-label="Optional check-in" data-testid="checkin-card" className="fixed right-4 bottom-4 z-40 w-[22rem] max-w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-4 shadow-lg">
      <p className="text-sm font-medium text-ink">Would you like to check how you are following this section?</p>
      <p className="mt-1 text-sm text-ink-2">It takes a few seconds and is optional.</p>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => onChoose("continue_learning")}>
          Not now
        </Button>
        <Button size="sm" onClick={() => onChoose("check_in")}>
          Check in
        </Button>
      </div>
    </section>
  );
}
