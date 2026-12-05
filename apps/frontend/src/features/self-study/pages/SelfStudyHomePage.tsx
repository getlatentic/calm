import { useState } from "react";

import { refusalOf, type Topic } from "@/features/self-study/api/selfStudy";
import { AskBox } from "@/features/self-study/components/AskBox";
import { Suggestions } from "@/features/self-study/components/ChatLines";
import { HomeAnswer } from "@/features/self-study/components/HomeAnswer";
import {
  HomeHeader,
  HomeIntro,
  HomeMain,
  HomeTitle,
  TopicsSection,
  TourReopenButton,
} from "@/features/self-study/components/HomeParts";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import { ErrorText, HintText } from "@/features/self-study/components/Text";
import { TourCard } from "@/features/self-study/components/TourCard";
import { useStartSession, useTopics } from "@/features/self-study/hooks/useSelfStudy";
import { useTourCard } from "@/features/self-study/hooks/useTourCard";
import { resolveHomeAnswer } from "@/features/self-study/services/homeAnswer";
import { homeNotices, openingLesson, showsTopics, topicsStatus } from "@/features/self-study/services/homePage";

type LessonTopicsProps = {
  onPick: (id: string) => void;
  status: ReturnType<typeof topicsStatus>;
  topics: Topic[];
};

function LessonTopics({ status, topics, onPick }: LessonTopicsProps) {
  return (
    <TopicsSection>
      {status.loading && <HintText>Loading lessons…</HintText>}
      {status.failed && <ErrorText>The lessons couldn't be loaded. Please refresh in a moment.</ErrorText>}
      {status.empty && <HintText>No lessons are open for self-study yet.</HintText>}
      <Suggestions items={topics.map((topic) => ({ id: topic.plan_version_id, label: topic.title }))} onPick={onPick} />
    </TopicsSection>
  );
}

/**
 * Where self-study starts: the guided tour over the page first, then one box and the lessons that
 * are ready. A request is matched to the lessons by its words; anything outside them gets a plain
 * no and the topics that are ready. Once a request is answered, the answer carries the lessons, so
 * the full list steps aside.
 */
export function SelfStudyHomePage() {
  const { data: topics = [], isLoading, isError } = useTopics();
  const start = useStartSession();
  const [asked, setAsked] = useState<null | string>(null);
  const tour = useTourCard();

  const answer = resolveHomeAnswer(asked, topics);
  const notices = homeNotices(refusalOf(start.error), start.isError);
  const status = topicsStatus(isLoading, isError, topics.length);
  const showReopen = !tour.open;
  const showTopics = showsTopics(answer);
  const opening = openingLesson(start.isPending, start.variables);
  const pick = (id: string) => start.mutate({ planVersionId: id, guided: false });
  const pickOnTour = (id: string) => start.mutate({ planVersionId: id, guided: true });

  return (
    <SelfStudyShell>
      <HomeMain>
        <HomeHeader>
          <HomeTitle>What would you like to study?</HomeTitle>
          <HomeIntro>Study a lesson from your class, with a check-in when you look away from it.</HomeIntro>
          {showReopen && <TourReopenButton onClick={tour.reopen} />}
        </HomeHeader>
        <HomeAnswer answer={answer} onPick={pick} />
        <AskBox
          busy={start.isPending}
          placeholder="For example: I keep mixing up equivalent fractions"
          onSend={setAsked}
        />
        {notices.rateLimited && (
          <ErrorText>You've opened several lessons this hour. Try again a little later.</ErrorText>
        )}
        {notices.openFailed && <ErrorText>That lesson couldn't be opened just now. Please try again.</ErrorText>}
        {showTopics && <LessonTopics status={status} topics={topics} onPick={pick} />}
      </HomeMain>
      {tour.open && (
        <TourCard
          offer={{ topics, loading: isLoading, opening, failed: start.isError }}
          onPick={pickOnTour}
          onSkip={tour.skip}
        />
      )}
    </SelfStudyShell>
  );
}
