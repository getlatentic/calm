"use client";

import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";

type Props = {
  answeredByObjective: Record<string, { answered: number; total: number }>;
  onGenerate: () => void;
  isGenerating: boolean;
};

/** Post-submit panel: per-objective answered recap + "generate my pack". */
export function ExitAssessmentSubmittedPanel({
  answeredByObjective,
  onGenerate,
  isGenerating,
}: Props) {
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
      <Button variant="primary" onClick={onGenerate} disabled={isGenerating}>
        {isGenerating ? "Building your pack…" : "Generate my personalised study pack"}
      </Button>
    </div>
  );
}

/** Final step: confirmation + link to the rendered personalised pack. */
export function ExitAssessmentGeneratedPanel({ artefactId }: { artefactId: string | null }) {
  return (
    <section className="flex flex-col items-start gap-4 rounded-2xl border border-(--line) bg-(--surface) p-6">
      <h2 className="text-lg font-semibold text-(--ink)">
        Your personalised study pack is ready 🎉
      </h2>
      <p className="text-(--muted)">
        It was tailored to how you did on each objective in this lesson.
      </p>
      <div className="flex gap-3">
        {artefactId && (
          <Link href={`/student/pack-runner?artefactId=${artefactId}`}>
            <Button variant="primary">Open my study pack</Button>
          </Link>
        )}
        <Link href="/student">
          <Button variant="ghost">Back to my lessons</Button>
        </Link>
      </div>
    </section>
  );
}
