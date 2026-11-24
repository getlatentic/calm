import type { SessionSummary, Suggestion } from "@calm/attention";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

interface Props {
  summary: SessionSummary;
  suggestions: readonly Suggestion[];
  onSuggestion: (id: Suggestion["id"], accepted: boolean) => void;
  onDownload: () => void;
  onClose: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * What happened this session, in the learner's own terms, and what their history now suggests
 * changing. A suggestion is applied only when the learner chooses it. Nothing here scores attention.
 */
export function SessionReviewDialog({ summary, suggestions, onSuggestion, onDownload, onClose }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="session-review" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Session summary</DialogTitle>
          <DialogDescription>{summary.lessonTitle}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-1 text-sm text-ink-2">
          <li>{summary.selfCaught === 0 ? "You did not mark any moments of drifting." : `You marked ${plural(summary.selfCaught, "moment", "moments")} when your mind wandered.`}</li>
          <li>
            {plural(summary.randomProbes, "scheduled thought check", "scheduled thought checks")} answered and {plural(summary.checkins, "optional check-in", "optional check-ins")} offered.
          </li>
          <li>{summary.actionsChosen.length === 0 ? "You carried on with the note." : `Actions you chose: ${summary.actionsChosen.join(", ")}.`}</li>
        </ul>
        {suggestions.length > 0 ? (
          <section aria-label="Suggestions for next time" className="grid gap-2 border-t border-line pt-3">
            <h3 className="text-sm font-medium text-ink">For next time</h3>
            {suggestions.map((s) => (
              <div key={s.id} className="grid gap-2 rounded-lg border border-line p-3" data-testid={`suggestion-${s.id}`}>
                <p className="text-sm font-medium text-ink">{s.title}</p>
                <p className="text-sm text-ink-2">{s.detail}</p>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => onSuggestion(s.id, false)}>
                    Not now
                  </Button>
                  <Button size="sm" onClick={() => onSuggestion(s.id, true)}>
                    Apply
                  </Button>
                </div>
              </div>
            ))}
          </section>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onDownload}>
            Download session data
          </Button>
          <Button onClick={onClose}>Finish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
