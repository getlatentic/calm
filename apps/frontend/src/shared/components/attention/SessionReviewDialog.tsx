import type { SessionSummary, Suggestion } from "@calm/attention";
import { CheckCircle2Icon, LightbulbIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { actionsLine } from "./attentionCopy";
import { DialogIcon, Stat, StatGrid, SuggestionCard, SuggestionList, SummaryLine } from "./AttentionParts";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

type Props = {
  summary: SessionSummary;
  suggestions: readonly Suggestion[];
  onSuggestion: (id: Suggestion["id"], accepted: boolean) => void;
  onDownload: () => void;
  onClose: () => void;
}

function Suggestions({ suggestions, onSuggestion }: Pick<Props, "suggestions" | "onSuggestion">) {
  if (suggestions.length === 0) return null;
  return (
    <SuggestionList
      heading={
        <>
          <LightbulbIcon className="size-4 text-accent-deep" aria-hidden />
          For next time
        </>
      }
    >
      {suggestions.map((s) => (
        <SuggestionCard key={s.id} id={s.id} title={s.title} detail={s.detail}>
          <Button variant="ghost" size="sm" onClick={() => onSuggestion(s.id, false)}>
            Not now
          </Button>
          <Button size="sm" onClick={() => onSuggestion(s.id, true)}>
            Apply
          </Button>
        </SuggestionCard>
      ))}
    </SuggestionList>
  );
}

/**
 * What happened this session, in the learner's own terms, and what their history now suggests
 * changing. A suggestion is applied only when the learner chooses it. Nothing here scores attention.
 */
export function SessionReviewDialog({ summary, suggestions, onSuggestion, onDownload, onClose }: Props) {
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent data-testid="session-review" className="sm:max-w-md">
        <DialogHeader className="items-start gap-3">
          <DialogIcon tone="success">
            <CheckCircle2Icon className="size-5" />
          </DialogIcon>
          <DialogTitle className="text-lg leading-tight">Session summary</DialogTitle>
          <DialogDescription>{summary.lessonTitle}</DialogDescription>
        </DialogHeader>
        <StatGrid>
          <Stat value={summary.selfCaught} label="moments you marked" />
          <Stat value={summary.randomProbes} label="thought checks answered" />
          <Stat value={summary.checkins} label="check-ins offered" />
        </StatGrid>
        <SummaryLine>{actionsLine(summary.actionsChosen)}</SummaryLine>
        <Suggestions suggestions={suggestions} onSuggestion={onSuggestion} />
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
