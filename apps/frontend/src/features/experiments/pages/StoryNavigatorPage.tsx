import { useMemo } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { useExperiments } from "../hooks/useExperiments";
import { IntroHeader } from "./parts/IntroHeader";
import { NoExperiments, SchemeGroupCard, StoryNavigatorLayout } from "./parts/StoryNavigatorParts";
import { ErrorText, MutedText } from "./parts/Text";
import { groupBySchemeOfWork } from "./storyNavigation";

/**
 * The scheme-of-work entry into Experiment Stories: browse experiments grouped by
 * their curriculum context (subject · grade · class · term), then open any lesson's
 * story to walk its pipeline — rendered artefacts with a per-step generation trace.
 */
export function StoryNavigatorPage() {
  const experimentsQuery = useExperiments({});
  const experiments = useMemo(() => experimentsQuery.data ?? [], [experimentsQuery.data]);
  const groups = useMemo(() => groupBySchemeOfWork(experiments), [experiments]);
  const { isLoading } = experimentsQuery;
  const isEmpty = !isLoading && experiments.length === 0;

  return (
    <StoryNavigatorLayout>
      <IntroHeader
        eyebrow="Experiment stories"
        eyebrowSize="normal"
        eyebrowTone="muted"
        title="Browse by scheme of work"
      >
        <MutedText>
          Pick a subject and lesson to walk its experiment story end to end — rendered artefacts, with every generated
          step traceable to its raw LLM calls.
        </MutedText>
      </IntroHeader>

      {isLoading && <ContentSkeleton label="Loading experiments" />}
      {experimentsQuery.isError && <ErrorText>Couldn&apos;t load experiments.</ErrorText>}
      {isEmpty && <NoExperiments />}

      {groups.map((group) => (
        <SchemeGroupCard key={group.key} group={group} />
      ))}
    </StoryNavigatorLayout>
  );
}
