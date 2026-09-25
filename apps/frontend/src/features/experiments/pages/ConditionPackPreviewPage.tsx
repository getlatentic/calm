import { Link, usePathname, useRouter, useSearchParams } from "@/shared/router";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";
import { Part1Review } from "@/features/study-review/Part1Review";
import { usePackManifest } from "@/features/study-review/usePackManifest";

import { JourneyPack } from "../components/JourneyPack";
import { useDownloadPackPdf } from "../hooks/useDownloadLessonPlanPdf";
import { useExperiment } from "../hooks/useExperiments";

const VALID_CODES = new Set(["c0", "c1", "c2", "c3"]);

/**
 * Researcher-facing READ-ONLY preview of one H1 condition's review pack
 * (C0–C3). Walks the experiment's executions, offers every succeeded run of
 * the condition (a study's draws; `?draw=N`, else the latest), and renders the chosen
 * pack via `JourneyPack` with whatever the study's raters recorded about it. The raw `artefact_id` is shown small in the header for
 * cross-reference with logs / the replay surface.
 */
export function ConditionPackPreviewPage({
  experimentId,
  conditionCode,
}: {
  experimentId: string;
  conditionCode: string;
}) {
  const normalised = conditionCode.toLowerCase();
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const downloadPdf = useDownloadPackPdf();
  // Every succeeded run of this condition, one per H1 execution (a study's draws), oldest first.
  const draws = (experiment?.executions ?? [])
    .filter((execution) => execution.hypothesis === "H1")
    .sort((a, b) => a.attempt_number - b.attempt_number)
    .flatMap((execution) =>
      (execution.condition_runs ?? [])
        .filter(
          (run) =>
            run.condition_code.toLowerCase() === normalised &&
            /succeed|complete|done/i.test(run.status) &&
            Boolean(run.artefact_id),
        )
        .map((run) => ({ attempt: execution.attempt_number, artefactId: run.artefact_id as string })),
    );
  const router = useRouter();
  const pathname = usePathname();
  const requested = Number(useSearchParams().get("draw"));
  const draw = draws.find((each) => each.attempt === requested) ?? draws[draws.length - 1];
  const artefactId = draw?.artefactId;

  const manifestQuery = usePackManifest(artefactId);

  if (!VALID_CODES.has(normalised)) {
    return (
      <main className="w-full py-4">
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">Unknown condition</h1>
          <p className="text-sm text-(--muted)">
            <code>{conditionCode}</code> is not one of the H1 conditions (C0, C1, C2, C3).
          </p>
        </Card>
      </main>
    );
  }

  if (experimentQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading experiment…</p>
        </Card>
      </main>
    );
  }

  if (!experiment) {
    return (
      <main className="w-full py-4">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Experiment not found.</p>
        </Card>
      </main>
    );
  }

  if (!artefactId) {
    return (
      <main className="w-full py-4">
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">
            {normalised.toUpperCase()} hasn&apos;t been generated yet
          </h1>
          <p className="text-sm text-(--muted)">
            No succeeded condition run for {normalised.toUpperCase()} in this experiment&apos;s
            executions.
          </p>
          <Link
            className="text-sm font-semibold text-(--accent-deep) hover:underline"
            href={`/research/experiments/${experimentId}/run`}
          >
            Open Test tab to trigger a run →
          </Link>
        </Card>
      </main>
    );
  }

  if (manifestQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading {normalised.toUpperCase()} pack…</p>
        </Card>
      </main>
    );
  }

  if (manifestQuery.isError || !manifestQuery.data) {
    return (
      <main className="w-full py-4">
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">
            Couldn&apos;t load {normalised.toUpperCase()} pack
          </h1>
          <p className="text-sm text-(--muted)">Artefact: {artefactId}</p>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex w-full flex-col gap-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-(--line) pb-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            {normalised.toUpperCase()} pack · read only
          </p>
          <p className="text-sm text-(--muted)">
            The generated study pack for condition {normalised.toUpperCase()}. View only — packs
            are immutable once generated; teacher governance (C4) happens on the Results tab.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <p className="font-mono text-xs text-(--muted)" title={artefactId}>
            {artefactId.slice(0, 10)}…
          </p>
          <Button
            size="sm"
            variant="secondary"
            isLoading={downloadPdf.isPending}
            onClick={() => downloadPdf.mutate(artefactId)}
          >
            Export PDF
          </Button>
        </div>
      </div>

      {draws.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Draw">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Draw
          </span>
          {draws.map((each) => (
            <Button
              key={each.artefactId}
              size="sm"
              variant={each.artefactId === artefactId ? "primary" : "outline"}
              onClick={() => router.replace(`${pathname}?draw=${each.attempt}`)}
            >
              {each.attempt}
            </Button>
          ))}
        </div>
      ) : null}

      {experiment.plan_version_id ? (
        <Part1Review planVersionId={experiment.plan_version_id} noteId={artefactId} />
      ) : (
        <Card padding="lg">
          <JourneyPack manifest={manifestQuery.data} />
        </Card>
      )}
    </main>
  );
}
