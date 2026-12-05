import { Button } from "@/shared/components/ui/button";

import type { Hypothesis } from "../../lib/experiments";

import { teacherOwns } from "../../lib/generationState";

/** Some conditions failed: they are retried one by one in the conditions table, not as a set. */
export function PartialFailureNotice({ failedConditions }: { failedConditions: string[] }) {
  const names = failedConditions.join(", ");
  const pronoun = failedConditions.length === 1 ? "it" : "them";
  return (
    <p className="border border-destructive/30 bg-destructive/40 px-3 py-2 text-sm text-foreground">
      <span className="font-semibold text-destructive">
        {names} failed to generate
      </span>{" "}
      — retry {pronoun} in the conditions table below. The
      other conditions succeeded and are frozen, so the whole set is not re-run.
    </p>
  );
}

type FailedNoticeProps = {
  hypothesis: Hypothesis;
  isGenerating: boolean;
  message: null | string;
  onGenerate: () => void;
};

function FailedRecovery({
  hypothesis,
  isGenerating,
  onGenerate,
}: Omit<FailedNoticeProps, "message">) {
  if (teacherOwns(hypothesis)) {
    return (
      <p className="text-xs text-muted-foreground">
        Ask the teacher to re-run “Create the class revision note” to regenerate C0–C3.
      </p>
    );
  }
  return (
    <Button isLoading={isGenerating} size="sm" variant="secondary" onClick={onGenerate}>
      Try again
    </Button>
  );
}

/** The whole run failed: H1 is recovered by the teacher, H2 can be launched again here. */
export function FailedNotice({ hypothesis, message, isGenerating, onGenerate }: FailedNoticeProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-destructive">{message}</p>
      <FailedRecovery hypothesis={hypothesis} isGenerating={isGenerating} onGenerate={onGenerate} />
    </div>
  );
}
