import type { ReactNode } from "react";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";

import { submittedView } from "@/features/student/lib/exitAssessmentRows";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { Panel, PanelActions, PanelSpacedNote, PanelTitle } from "./ExitAssessmentParts";

type Props = {
  /** The student took this assessment on an earlier visit. */
  alreadySubmitted?: boolean;
  answeredByObjective: Record<string, { answered: number; total: number }>;
  objectives: ExitAssessmentObjective[];
};

function TallyList({ hidden, children }: { children: ReactNode; hidden: boolean }) {
  const layout = hidden ? "hidden" : "my-2 text-sm text-muted-foreground";
  return <ul className={layout}>{children}</ul>;
}

function TallyItem({ children }: { children: ReactNode }) {
  return <li>{children}</li>;
}

/**
 * Post-submit panel: per-objective recap + an "awaiting approval" notice. The
 * personalised revision note is generated automatically on submit and held for
 * teacher review — the student sees it later, only once a teacher approves it.
 */
export function ExitAssessmentSubmittedPanel({ objectives, answeredByObjective, alreadySubmitted = false }: Props) {
  const view = submittedView(objectives, answeredByObjective, alreadySubmitted);
  return (
    <Panel>
      <PanelTitle>{view.title}</PanelTitle>
      <TallyList hidden={view.tallyHidden}>
        {view.tallies.map((tally) => (
          <TallyItem key={tally.id}>{tally.text}</TallyItem>
        ))}
      </TallyList>
      <PanelSpacedNote>{view.note}</PanelSpacedNote>
      <PanelActions>
        <Link className={buttonVariants()} href="/learn">
          Back to my lessons
        </Link>
      </PanelActions>
    </Panel>
  );
}
