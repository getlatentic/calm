import { ExperimentDetail, Hypothesis } from "../lib/experiments";

const succeeded = (status: string) => /succeed|complete|done/i.test(status);

function Tile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="border border-(--line) bg-(--surface) p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--muted)">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-(--ink)">{value}</p>
      <p className="mt-1 text-xs text-(--ink-2)">{detail}</p>
    </div>
  );
}

function notes(experiment: ExperimentDetail, hypothesis: Hypothesis) {
  const executions = (experiment.executions ?? []).filter((item) => item.hypothesis === hypothesis);
  const runs = executions.flatMap((item) => item.condition_runs ?? []).filter((run) => succeeded(run.status));
  return {
    executions: executions.length,
    notes: runs.length,
    conditions: [...new Set(runs.map((run) => run.condition_code))].sort(),
    learners: new Set(runs.flatMap((run) => (run.learner_id ? [run.learner_id] : []))).size,
  };
}

/** What an ended experiment generated, over every run it made rather than the latest one. */
export function ConcludedGeneration({ experiment }: { experiment: ExperimentDetail }) {
  const h1 = notes(experiment, "H1");
  const h2 = notes(experiment, "H2");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Tile
        label="H1 · class revision notes"
        value={String(h1.notes)}
        detail={
          h1.executions > 0
            ? `${h1.conditions.join(", ")} · ${h1.executions} ${h1.executions === 1 ? "draw" : "draws"}`
            : "H1 was not run"
        }
      />
      <Tile
        label="H2 · learner revision notes"
        value={String(h2.notes)}
        detail={
          h2.executions > 0
            ? `${h2.conditions.join(" and ")} for ${h2.learners} ${h2.learners === 1 ? "learner" : "learners"}`
            : "H2 was not run for this lesson"
        }
      />
    </div>
  );
}
