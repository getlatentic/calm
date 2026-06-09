"use client";

import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";

type Props = {
  answeredByObjective: Record<string, { answered: number; total: number }>;
};

/**
 * Post-submit panel: per-objective recap + an "awaiting approval" notice. The
 * personalised review note is generated automatically on submit and held for
 * teacher review — the student sees it later, only once a teacher approves it.
 */
export function ExitAssessmentSubmittedPanel({ answeredByObjective }: Props) {
  return (
    <div className="rounded-2xl border border-(--line) bg-(--surface) p-5">
      <p className="font-medium text-(--ink)">Recorded ✓ — your answers were graded.</p>
      <ul className="my-2 text-sm text-(--muted)">
        {Object.entries(answeredByObjective).map(([objectiveId, tally]) => (
          <li key={objectiveId}>
            {objectiveId}: {tally.answered}/{tally.total} answered
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-(--muted)">
        Your personalised review note is being prepared. It will appear in your lessons once
        your teacher has reviewed and approved it.
      </p>
      <div className="mt-4">
        <Link href="/research/student">
          <Button variant="primary">Back to my lessons</Button>
        </Link>
      </div>
    </div>
  );
}
