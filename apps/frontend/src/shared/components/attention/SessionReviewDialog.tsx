import type { SessionSummary, Suggestion } from "@calm/attention";

import { CheckCircle2Icon, LightbulbIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import { actionsLine } from "./attentionCopy";
import { DialogIcon, Stat, StatGrid, SuggestionCard, SuggestionList, SummaryLine } from "./AttentionParts";

type Props = {
  onClose: () => void;
  onDownload: () => void;
  onSuggestion: (id: Suggestion["id"], accepted: boolean) => void;
  suggestions: readonly Suggestion[];
  summary: SessionSummary;
};

function Suggestions({ suggestions, onSuggestion }: Pick<Props, "onSuggestion" | "suggestions">) {
  if (suggestions.length === 0) {
    return null;
  }
  return (
    <SuggestionList
      heading={
        <>
          <LightbulbIcon aria-hidden className="text-accent-deep size-4" />
          For next time
        </>
      }
    >
      {suggestions.map((s) => (
        <SuggestionCard key={s.id} detail={s.detail} id={s.id} title={s.title}>
          <Button size="sm" variant="ghost" onClick={() => onSuggestion(s.id, false)}>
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
    if (!open) {
      onClose();
    }
  };
  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="session-review">
        <DialogHeader className="items-start gap-3">
          <DialogIcon tone="success">
            <CheckCircle2Icon className="size-5" />
          </DialogIcon>
          <DialogTitle className="text-lg leading-tight">Session summary</DialogTitle>
          <DialogDescription>{summary.lessonTitle}</DialogDescription>
        </DialogHeader>
        <StatGrid>
          <Stat label="moments you marked" value={summary.selfCaught} />
          <Stat label="thought checks answered" value={summary.randomProbes} />
          <Stat label="check-ins offered" value={summary.checkins} />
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
