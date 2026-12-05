import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";

import { useDownloadLessonPlanPdf } from "../hooks/useDownloadLessonPlanPdf";
import { useExperiment } from "../hooks/useExperiments";
import { resolveLessonPlanPreview } from "./lessonPlanPreview";

/** The read-only plan page's view, and the PDF download it offers. */
export function useLessonPlanPreview(experimentId: string) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id;
  const planQuery = usePlanVersion(planVersionId);
  const downloadPdf = useDownloadLessonPlanPdf(planVersionId);

  const view = resolveLessonPlanPreview({
    loading: experimentQuery.isLoading || planQuery.isLoading,
    experiment,
    planVersionId,
    plan: planQuery.data,
    planFailed: planQuery.isError,
  });

  return { view, exporting: downloadPdf.isPending, exportPdf: () => downloadPdf.mutate() };
}
