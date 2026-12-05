import { Card, CardContent } from "@/shared/components/ui/card";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link } from "@/shared/router";

import { setupSteps, type StepState } from "../lib/setupViews";

const MARKER_BASE =
  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ";

const MARKER_CLASS: Record<StepState, string> = {
  done: `${MARKER_BASE  }bg-primary text-white`,
  current: `${MARKER_BASE  }border-2 border-primary text-primary`,
  todo: `${MARKER_BASE  }border border-border text-muted-foreground`,
};

const LABEL_CLASS: Record<StepState, string> = {
  current: "text-sm font-semibold text-foreground",
  done: "text-sm text-foreground",
  todo: "text-sm text-muted-foreground",
};

type SchoolSetupProgressProps = {
  schoolId: string;
  /** Drives the done/current cues — a class workspace is the gate for learners + experiments. */
  workspaceCount: number;
};

/**
 * A numbered progress rail above the school-setup tabs: details, then a class and teacher, then
 *  learners, and for a researcher an experiment. Learners need a class first.
 */
export function SchoolSetupProgress({
  schoolId,
  workspaceCount,
}: SchoolSetupProgressProps) {
  const { data: actor } = useAuthMe();
  const steps = setupSteps({ schoolId, workspaceCount, isResearchManager: Boolean(actor?.is_research_manager) });

  return (
    <Card size="sm">
      <CardContent>
        <nav aria-label="School setup progress">
          <ol className="flex flex-wrap items-center gap-x-3 gap-y-3">
            {steps.map((step) => (
              <li key={step.n} className="flex items-center gap-3">
                <Link className="flex items-center gap-2" href={step.href}>
                  <span className={MARKER_CLASS[step.state]}>{step.marker}</span>
                  <span className={LABEL_CLASS[step.state]}>{step.label}</span>
                </Link>
                {step.hasArrow && (
                  <span aria-hidden className="text-muted-foreground">
                    →
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </CardContent>
    </Card>
  );
}

