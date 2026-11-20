import { Link, usePathname, useRouter, useSearchParams } from "@/shared/router";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { Part1Review } from "@/features/study-review/Part1Review";
import { usePackManifest } from "@/features/study-review/usePackManifest";

import { JourneyPack } from "../components/JourneyPack";
import { useDownloadPackPdf } from "../hooks/useDownloadLessonPlanPdf";
import { useExperiment } from "../hooks/useExperiments";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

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
        .map((run) => ({
          attempt: execution.attempt_number,
          artefactId: run.artefact_id as string,
        })),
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
        <Card><CardContent className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Unknown condition</h1>
          <p className="text-sm text-muted-foreground">
            <code>{conditionCode}</code> is not one of the H1 conditions (C0, C1, C2, C3).
          </p>
        </CardContent></Card>
      </main>
    );
  }

  if (experimentQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <ContentSkeleton label="Loading experiment" />
        </CardContent></Card>
      </main>
    );
  }

  if (!experiment) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <p className="text-sm text-muted-foreground">Experiment not found.</p>
        </CardContent></Card>
      </main>
    );
  }

  if (!artefactId) {
    return (
      <main className="w-full py-4">
        <Card><CardContent className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">
            {normalised.toUpperCase()} hasn&apos;t been generated yet
          </h1>
          <p className="text-sm text-muted-foreground">
            No succeeded condition run for {normalised.toUpperCase()} in this experiment&apos;s
            executions.
          </p>
          <Link
            className="text-sm font-semibold text-primary hover:underline"
            href={`/research/experiments/${experimentId}/run`}
          >
            Open Test tab to trigger a run →
          </Link>
        </CardContent></Card>
      </main>
    );
  }

  if (manifestQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <ContentSkeleton label={`Loading ${normalised.toUpperCase()} pack`} />
        </CardContent></Card>
      </main>
    );
  }

  if (manifestQuery.isError || !manifestQuery.data) {
    return (
      <main className="w-full py-4">
        <Card><CardContent className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">
            Couldn&apos;t load {normalised.toUpperCase()} pack
          </h1>
          <p className="text-sm text-muted-foreground">Artefact: {artefactId}</p>
        </CardContent></Card>
      </main>
    );
  }

  const code = normalised.toUpperCase();
  return (
    <main className="flex w-full flex-col gap-8 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-lg font-semibold text-foreground" title={artefactId}>
            {code} · class revision note
          </h2>
          {draws.length > 1 ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Draw</span>
              <ToggleGroup
                aria-label="Draw"
                size="sm"
                spacing={1}
                value={[String(draw?.attempt)]}
                onValueChange={(next) => {
                  if (next[0]) router.replace(`${pathname}?draw=${next[0]}`);
                }}
              >
                {draws.map((each) => (
                  <ToggleGroupItem key={each.attempt} value={String(each.attempt)}>
                    {each.attempt}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          ) : null}
        </div>
        <Button
          variant="link"
          disabled={downloadPdf.isPending}
          onClick={() => downloadPdf.mutate(artefactId)}
          className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
        >
          {downloadPdf.isPending ? "Exporting…" : "PDF"}
        </Button>
      </div>

      {experiment.plan_version_id ? (
        <Part1Review planVersionId={experiment.plan_version_id} noteId={artefactId} />
      ) : (
        <Card><CardContent>
          <JourneyPack manifest={manifestQuery.data} />
        </CardContent></Card>
      )}
    </main>
  );
}
