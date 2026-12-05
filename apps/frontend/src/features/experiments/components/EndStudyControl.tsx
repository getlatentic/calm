import { useState } from "react";
import type { ReactNode } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import { assertNever } from "../lib/assertNever";
import { resolveEndStudy } from "../lib/endStudyView";

type EndStudyControlProps = {
  isEnded: boolean;
  endedBy?: string | null;
  onEnd: () => void;
  isEnding: boolean;
};

function ControlRow({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2">{children}</div>;
}

/**
 * Research-manager end-study action: shows the study lifecycle state and, while
 * active, an inline confirm before closing it (ending a study stops new executions).
 */
export function EndStudyControl({ isEnded, endedBy, onEnd, isEnding }: EndStudyControlProps) {
  const [confirming, setConfirming] = useState(false);
  const view = resolveEndStudy({ isEnded, endedBy, confirming });

  switch (view.kind) {
    case "ended":
      return (
        <ControlRow>
          <Badge variant="success">Ended</Badge>
          {view.endedBy && <span className="text-xs text-muted-foreground">by {view.endedBy}</span>}
        </ControlRow>
      );
    case "confirming":
      return (
        <ControlRow>
          <span className="text-xs text-muted-foreground">End this study?</span>
          <Button size="sm" variant="destructive" onClick={onEnd} isLoading={isEnding}>
            Confirm end
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={isEnding}>
            Cancel
          </Button>
        </ControlRow>
      );
    case "active":
      return (
        <ControlRow>
          <Badge variant="default">Active</Badge>
          <Button size="sm" variant="secondary" onClick={() => setConfirming(true)}>
            End study
          </Button>
        </ControlRow>
      );
    default:
      return assertNever(view);
  }
}
