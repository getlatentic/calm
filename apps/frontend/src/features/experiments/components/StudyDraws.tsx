import { ExperimentExecution } from "../lib/experiments";
import { ExperimentConditionGrid } from "./ExperimentConditionGrid";

/** Every draw of an imported study's conditions, each with its own notes and preview links. */
export function StudyDraws({
  draws,
  experimentBaseHref,
  onExportPack,
  exportingArtefactId,
}: {
  draws: ExperimentExecution[];
  experimentBaseHref: string;
  onExportPack: (artefactId: string) => void;
  exportingArtefactId: string | null;
}) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-(--ink-2)">
        The study generated each condition {draws.length} times, and its raters scored every
        draw. Each preview shows that draw&apos;s note with its ratings.
      </p>
      {draws.map((draw) => (
        <section key={draw.execution_id} className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
            Draw {draw.attempt_number} of {draws.length} — C0–C3
          </p>
          <ExperimentConditionGrid
            runs={draw.condition_runs ?? []}
            experimentBaseHref={experimentBaseHref}
            draw={draw.attempt_number}
            onExportPack={onExportPack}
            exportingArtefactId={exportingArtefactId}
          />
        </section>
      ))}
    </div>
  );
}
