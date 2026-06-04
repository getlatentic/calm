"use client";

import { SyntheticTestPanel } from "../components/SyntheticTestPanel";
import { useExperiment } from "../hooks/useExperiments";

/** Run tab: the synthetic test harness (the "do" surface). Progress streams to Live. */
export default function ExperimentRunPage({ experimentId }: { experimentId: string }) {
  const { data: experiment } = useExperiment(experimentId);
  return (
    <div className="space-y-3 py-4">
      <p className="text-sm text-(--muted)">
        A dry run of the pipeline. Generate the packs, let the synthetic teacher and raters work,
        and watch it stream on the <span className="font-semibold">Live</span> tab. Results land on
        the <span className="font-semibold">Results</span> tab.
      </p>
      <SyntheticTestPanel
        experimentId={experimentId}
        readiness={experiment?.readiness}
        context={{
          schoolName: experiment?.school_name,
          className: experiment?.class_name,
          subjectName: experiment?.subject_name,
          gradeLevel: experiment?.grade_level,
          term: experiment?.term,
          lessonTitle: experiment?.lesson_title,
        }}
      />
    </div>
  );
}
