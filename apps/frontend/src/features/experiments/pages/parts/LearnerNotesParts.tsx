import type { ReactNode } from "react";

import { Link } from "@/shared/router";

import type { ExperimentFocalCase } from "../../lib/experiments";

/** The learner whose notes are compared, with a way back to the list of focal learners. */
export function LearnerHeader({
  experimentId,
  focalCase,
}: {
  experimentId: string;
  focalCase: ExperimentFocalCase;
}) {
  const learnerName = focalCase.learner_name ?? focalCase.learner_id;
  return (
    <header className="space-y-1">
      <Link
        href={`/research/experiments/${experimentId}/h2`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Focal learners
      </Link>
      <h2 className="text-lg font-semibold text-foreground">
        {learnerName}
        <span className="ml-2 font-normal text-muted-foreground capitalize">{focalCase.focal_type}</span>
      </h2>
    </header>
  );
}

/** The page around one learner's two notes. */
export function LearnerNotesLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-8 py-6">{children}</main>;
}
