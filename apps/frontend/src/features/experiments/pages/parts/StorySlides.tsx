import { SectionCompare } from "@calm/react";

import { ClassworkByObjective } from "@/features/study-classwork/ClassworkByObjective";
import { StudyLessonResults } from "@/features/study-ratings/StudyLessonResults";
import { Picker } from "@/shared/components/ui/Picker";

import type { JourneySlide } from "../../components/JourneySlides";
import type { StoryJourney } from "../useStoryJourney";

import { EvaluationCharts } from "../../components/charts/EvaluationCharts";
import { JourneyDiagnostic } from "../../components/JourneyDiagnostic";
import { JourneyPack } from "../../components/JourneyPack";
import { LearnerStateTable } from "../../components/LearnerStateTable";
import { StoryLessonPlan } from "../../components/StoryLessonPlan";
import { StoryRatings } from "../../components/StoryRatings";
import { objectiveStates } from "../../lib/learnerState";
import { bandLabel } from "../compareLabels";
import { Stack } from "./Layout";
import { MutedText } from "./Text";

function Ratings({ journey }: { journey: StoryJourney }) {
  if (journey.studyHasRatings) {
    return (
      <Stack gap={8}>
        <StudyLessonResults experimentId={journey.experimentId} />
      </Stack>
    );
  }
  return (
    <Stack gap={4}>
      <StoryRatings ratings={journey.ratings} />
      <EvaluationCharts statistics={journey.statistics} variant="headline" />
    </Stack>
  );
}

function evidenceSlide({ classwork, hasClasswork, objectives, diagnosticObjectives }: StoryJourney): JourneySlide {
  if (hasClasswork && classwork) {
    return {
      title: "Class work",
      subtitle: "What the learner answered, as the teacher marked it",
      body: <ClassworkByObjective classwork={classwork} objectives={objectives} />,
    };
  }
  return {
    title: "Exit assessment",
    subtitle: "What the learner answered",
    body: <JourneyDiagnostic objectives={diagnosticObjectives} />,
  };
}

function learnerStateSlide({ band, hasClasswork, focalCase, objectives }: StoryJourney): JourneySlide {
  return {
    title: "Learner state",
    subtitle: hasClasswork
      ? "Each objective's band, from the class work"
      : "Each objective's band, from the diagnostic",
    body: band ? (
      <LearnerStateTable objectives={objectives} states={objectiveStates(focalCase?.learner_state_snapshot)} />
    ) : (
      <MutedText>No focal learner for this lesson.</MutedText>
    ),
  };
}

function SchemeOfWork({ journey }: { journey: StoryJourney }) {
  const { curriculum } = journey;
  const placeLine = journey.place.join(" · ");
  const topic = curriculum?.topic ?? "Topic";
  const subtopic = curriculum?.subtopic ?? journey.lessonTitle;
  return (
    <div className="space-y-1 text-sm">
      <p className="text-muted-foreground">{placeLine}</p>
      <p className="text-foreground">
        <span className="text-muted-foreground">{topic} › </span>
        <span className="font-medium">{subtopic}</span>
      </p>
    </div>
  );
}

function notesSlide({ band, bandLabel: label, classNote }: StoryJourney): JourneySlide {
  const classManifest = band?.base ?? classNote;
  if (band?.base && band.personalised) {
    const compare = {
      leftLabel: "P0 · class note",
      rightLabel: "P1 · personalised",
      rightBadge: label,
      left: band.base,
      right: band.personalised,
      onSurface: true,
    };
    return {
      title: "Class and personalised notes",
      subtitle: `P0 beside P1 for ${band.learner_id} · ${label}`,
      body: (
        <SectionCompare {...compare} />
      ),
    };
  }
  return {
    title: "Class note",
    subtitle: "The class revision note every learner starts from",
    body: <JourneyPack manifest={classManifest} />,
  };
}

/** The steps of one learner's way through the experiment, each drawn from the real artefacts. */
export function storySlides(journey: StoryJourney): JourneySlide[] {
  return [
    { title: "Scheme of work", subtitle: "Where the teacher started", body: <SchemeOfWork journey={journey} /> },
    {
      title: "Lesson plan",
      subtitle: "Authored by the teacher",
      body: <StoryLessonPlan plan={journey.lessonPlan} />,
    },
    evidenceSlide(journey),
    learnerStateSlide(journey),
    notesSlide(journey),
    { title: "Ratings", subtitle: "From the blinded evaluation", body: <Ratings journey={journey} /> },
  ];
}

/** Chooses which focal learner the story follows; nothing when there is none. */
export function LearnerPicker({ journey }: { journey: StoryJourney }) {
  if (journey.bands.length === 0) return null;
  const options = [...journey.bands]
    .sort((a, b) => a.learner_id.localeCompare(b.learner_id))
    .map((entry) => ({
      value: entry.learner_id,
      label: `${entry.learner_id} · ${bandLabel(entry.band)}`,
    }));
  return (
    <Picker
      stacked
      label="Learner"
      options={options}
      value={journey.band?.learner_id}
      onChange={journey.chooseLearner}
    />
  );
}
