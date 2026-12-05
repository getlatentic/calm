import type { ReactElement } from "react";

import type { JourneySlide } from "@/features/experiments/components/JourneySlides";

import type { WalkthroughExample } from "./useWalkthroughExample";

import {
  CleanedStep,
  PagesStep,
  ScriptStep,
  TranscribedStep,
} from "./dataSteps";
import {
  ComparedStep,
  GroundingStep,
  LearnerStep,
  LessonStep,
  RatedNoteStep,
  RatersStep,
} from "./lessonSteps";
import { MutedNote } from "./StepParts";
import { DesignStep, ProvenanceStep, ResultsStep } from "./studySteps";

const NotInPart2 = () => (
  <MutedNote>
    This lesson was not in the study&apos;s Part 2. Choose a lesson with
    learners to see this step.
  </MutedNote>
);

const learnerIdOf = ({ learner }: WalkthroughExample) => learner?.learner_id ?? "";

function dataSlides({ lesson, transcripts }: WalkthroughExample): JourneySlide[] {
  return [
    {
      chapter: "From classroom to data",
      title: "Pages captured",
      subtitle: "What was photographed in the classroom",
      body: <PagesStep transcripts={transcripts} />,
    },
    {
      chapter: "From classroom to data",
      title: "Transcribed as written",
      subtitle:
        "The teacher's pages word for word; this record is never edited",
      body: <TranscribedStep transcripts={transcripts} />,
    },
    {
      chapter: "From classroom to data",
      title: "Cleaned, with reasons",
      subtitle:
        "What changed in the copy the study used, and what licensed each change",
      body: <CleanedStep transcripts={transcripts} />,
    },
    {
      chapter: "From classroom to data",
      title: "The structured plan",
      subtitle:
        "The cleaned pages as the lesson plan every note was written from",
      body: <LessonStep experimentId={lesson.experiment_id} />,
    },
  ];
}

function part1Slides({ record, draw }: WalkthroughExample): JourneySlide[] {
  const lessonStep = (body: ReactElement) => (record.experiment ? body : null);
  return [
    {
      chapter: "Part 1 · H1",
      title: "Grounding",
      subtitle: `A less grounded note beside C3, draw ${draw}`,
      body: lessonStep(<GroundingStep draw={draw} record={record} />),
    },
    {
      chapter: "Part 1 · H1",
      title: "A class note, rated",
      subtitle: `C3, draw ${draw}, objective by objective`,
      body: lessonStep(<RatedNoteStep draw={draw} record={record} />),
    },
  ];
}

function part2Slides(example: WalkthroughExample): JourneySlide[] {
  const { record, transcripts, learner } = example;
  const learnerId = learnerIdOf(example);
  const learnerStep = (body: ReactElement) => (learner ? body : <NotInPart2 />);
  return [
    {
      chapter: "Part 2 · H2",
      title: "A learner's class work",
      subtitle: "Their script as written, and as marked by objective",
      body: learnerStep(
        <ScriptStep
          learnerId={learnerId}
          record={record}
          transcripts={transcripts}
        />,
      ),
    },
    {
      chapter: "Part 2 · H2",
      title: "The learner's bands",
      subtitle: "Their band on each objective, read from the marked work",
      body: learnerStep(
        <LearnerStep learnerId={learnerId} record={record} />,
      ),
    },
    {
      chapter: "Part 2 · H2",
      title: "P0 beside P1, rated",
      subtitle: "The two notes as the raters compared them",
      body: learnerStep(
        <ComparedStep learnerId={learnerId} record={record} />,
      ),
    },
  ];
}

function findingsSlides({
  investigation,
  investigationId,
  tallies,
  record,
}: WalkthroughExample): JourneySlide[] {
  return [
    {
      chapter: "Findings",
      title: "Across the study",
      subtitle: "Every lesson pooled; each objective a data point",
      body: <ResultsStep investigationId={investigationId} />,
    },
    {
      chapter: "Findings",
      title: "How it was rated",
      subtitle: "Who rated what, and in which order",
      body: record.experiment ? <RatersStep record={record} /> : null,
    },
    {
      chapter: "Findings",
      title: "Provenance and limits",
      subtitle: "Where the record came from, and what it does not cover",
      body: (
        <ProvenanceStep
          investigation={investigation}
          record={record}
          tallies={tallies}
        />
      ),
    },
  ];
}

/** Every step of the walk, drawn on the chosen example. */
export function walkthroughSlides(example: WalkthroughExample): JourneySlide[] {
  const { investigation, design } = example;
  const designSlide: JourneySlide = {
    chapter: "The study",
    title: "Design",
    subtitle: "Its scope, its two parts, and each lesson's share",
    body: <DesignStep design={design} investigation={investigation} />,
  };
  return [
    designSlide,
    ...dataSlides(example),
    ...part1Slides(example),
    ...part2Slides(example),
    ...findingsSlides(example),
  ];
}
