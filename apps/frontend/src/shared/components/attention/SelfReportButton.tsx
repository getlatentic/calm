import { BrainIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

/** The learner's own report that their mind wandered: floating over a page, or in a column. */
export function SelfReportButton({ onReport, floating }: { onReport: () => void; floating: boolean }) {
  const position = floating ? "fixed bottom-4 left-4 z-40 shadow-md" : "self-start";
  return (
    <Button
      variant="outline"
      size="sm"
      data-testid="self-caught"
      onClick={onReport}
      className={cn("rounded-full bg-surface px-3.5", position)}
    >
      <BrainIcon />I noticed my mind wandering
    </Button>
  );
}
