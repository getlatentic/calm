import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { Stack, TabPage } from "./parts/Layout";
import { ClassNotesSection, LearnerNotesSection } from "./parts/CompareSections";
import { ErrorText } from "./parts/Text";
import { useExperimentCompare } from "./useExperimentCompare";

/**
 * Side-by-side condition comparison for one lesson, rendered as real study-pack
 * content and aligned section-by-section. Pick any two H1 conditions (C0→C3) to
 * compare grounding, and a band to compare its base (P0) vs personalised (P1) pack.
 */
export default function ExperimentComparePage({ experimentId }: { experimentId: string }) {
  const compare = useExperimentCompare(experimentId);

  return (
    <TabPage gap={6}>
      {compare.isError && <ErrorText className="mb-4">Couldn&apos;t load the comparison.</ErrorText>}
      {compare.isLoading && <ContentSkeleton label="Loading packs" />}

      {compare.loaded && (
        <Stack gap={10}>
          <ClassNotesSection compare={compare} />
          <LearnerNotesSection compare={compare} />
        </Stack>
      )}
    </TabPage>
  );
}
