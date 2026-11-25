import type { SessionSummary, Suggestion } from "@calm/attention";
import { CheckCircle2Icon, LightbulbIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

interface Props {
  summary: SessionSummary;
  suggestions: readonly Suggestion[];
  onSuggestion: (id: Suggestion["id"], accepted: boolean) => void;
  onDownload: () => void;
  onClose: () => void;
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg bg-sunken px-3 py-2">
      <p className="text-xl leading-none font-semibold text-ink">{value}</p>
      <p className="mt-1 text-xs text-ink-2">{label}</p>
    </div>
  );
}

/**
 * What happened this session, in the learner's own terms, and what their history now suggests
 * changing. A suggestion is applied only when the learner chooses it. Nothing here scores attention.
 */
export function SessionReviewDialog({ summary, suggestions, onSuggestion, onDownload, onClose }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="session-review" className="sm:max-w-md">
        <DialogHeader className="items-start gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-success-tint text-success-ink" aria-hidden>
            <CheckCircle2Icon className="size-5" />
          </span>
          <DialogTitle className="text-lg leading-tight">Session summary</DialogTitle>
          <DialogDescription>{summary.lessonTitle}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2">
          <Stat value={summary.selfCaught} label="moments you marked" />
          <Stat value={summary.randomProbes} label="thought checks answered" />
          <Stat value={summary.checkins} label="check-ins offered" />
        </div>
        <p className="text-sm text-ink-2">{summary.actionsChosen.length === 0 ? "You carried on with the note." : `Actions you chose: ${summary.actionsChosen.join(", ")}.`}</p>
        {suggestions.length > 0 ? (
          <section aria-label="Suggestions for next time" className="grid gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink">
              <LightbulbIcon className="size-4 text-accent-deep" aria-hidden />
              For next time
            </h3>
            {suggestions.map((s) => (
              <div key={s.id} className="grid gap-2 rounded-lg border border-line bg-accent-soft/40 p-3" data-testid={`suggestion-${s.id}`}>
                <div>
                  <p className="text-sm font-medium text-ink">{s.title}</p>
                  <p className="text-sm text-ink-2">{s.detail}</p>
                </div>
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
