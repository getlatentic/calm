import { usePackManifest } from "@/features/study-review/usePackManifest";
import { usePathname, useRouter, useSearchParams } from "@/shared/router";

import { chosenDraw, type PackDraw, packDraws } from "../lib/conditionRuns";
import { isH1Condition, previewStage } from "../lib/packPreview";
import { useDownloadPackPdf } from "./useDownloadLessonPlanPdf";
import { useExperiment } from "./useExperiments";

type PackManifest = NonNullable<ReturnType<typeof usePackManifest>["data"]>;

export type PackPreview =
  | {
      artefactId: string;
      chooseDraw: (attempt: string) => void;
      drawAttempt: number;
      draws: PackDraw[];
      exportPdf: { isPending: boolean; run: () => void };
      kind: "ready";
      manifest: PackManifest;
      planVersionId: null | string;
    }
  | { artefactId: string; kind: "packFailed"; }
  | { kind: "experimentMissing" }
  | { kind: "loadingExperiment" }
  | { kind: "loadingPack" }
  | { kind: "notGenerated" }
  | { kind: "unknownCode" };

/** One H1 condition's pack for the experiment: the chosen draw, its manifest and the stage the page is at. */
export function usePackPreview(experimentId: string, conditionCode: string): PackPreview {
  const experimentQuery = useExperiment(experimentId);
  const downloadPdf = useDownloadPackPdf();
  const router = useRouter();
  const pathname = usePathname();
  const requested = Number(useSearchParams().get("draw"));
  const draws = packDraws(experimentQuery.data?.executions ?? [], conditionCode);
  const draw = chosenDraw(draws, requested);
  const manifestQuery = usePackManifest(draw?.artefactId);

  const reading = previewStage({
    validCode: isH1Condition(conditionCode),
    experimentLoading: experimentQuery.isLoading,
    experiment: experimentQuery.data,
    draw,
    manifestLoading: manifestQuery.isLoading,
    manifest: manifestQuery.isError ? undefined : manifestQuery.data,
  });

  switch (reading.stage) {
    case "packFailed":
      return { kind: "packFailed", artefactId: reading.draw.artefactId };
    case "ready":
      return {
        kind: "ready",
        artefactId: reading.draw.artefactId,
        planVersionId: reading.experiment.plan_version_id,
        manifest: reading.manifest,
        draws,
        drawAttempt: reading.draw.attempt,
        chooseDraw: (attempt) => router.replace(`${pathname}?draw=${attempt}`),
        exportPdf: {
          isPending: downloadPdf.isPending,
          run: () => downloadPdf.mutate(reading.draw.artefactId),
        },
      };
    default:
      return { kind: reading.stage };
  }
}
