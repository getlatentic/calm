import { SyntheticTestPanel } from "../components/SyntheticTestPanel";
import { useExperiment } from "../hooks/useExperiments";
import { EndedNotice } from "./parts/EndedNotice";
import { TabPage } from "./parts/Layout";
import { MutedText } from "./parts/Text";

/** Run tab: the synthetic test harness (the "do" surface). Progress streams to Live. */
export default function ExperimentRunPage({ experimentId }: { experimentId: string }) {
  const { data: experiment } = useExperiment(experimentId);
  if (experiment?.lifecycle_status === "ended") {
    return <EndedNotice />;
  }

  return (
    <TabPage gap={4}>
      <MutedText>
        A dry run with a synthetic teacher, class and raters. It streams on Live; ratings land on Results.
      </MutedText>
      <SyntheticTestPanel
        context={{
          schoolName: experiment?.school_name,
          className: experiment?.class_name,
          subjectName: experiment?.subject_name,
          gradeLevel: experiment?.grade_level,
          term: experiment?.term,
          lessonTitle: experiment?.lesson_title,
        }}
        experimentId={experimentId}
        readiness={experiment?.readiness}
      />
    </TabPage>
  );
}
