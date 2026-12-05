import { ExperimentSummary } from "../lib/experiments";

/** Lifecycle state of a single lesson-preparation step. */
export type LessonPrepStatus = "auto" | "current" | "done" | "upcoming";

/** A lesson's per-student revision notes: students who have one, and those awaiting review. */
export type StudentNoteProgress = { awaiting: number; made: number };

/** One step in the teacher's lesson-preparation workflow (read-only view). */
export type LessonPrepStep = {
  detail: string;
  /** Where the teacher acts on this step, when it's the current actionable one. */
  href?: string;
  status: LessonPrepStatus;
  title: string;
};

type Assessment = { ready: boolean; sent: boolean };

/** The yes/no facts about one lesson that its prep steps are decided from. */
type PrepFacts = {
  assessment: Assessment;
  awaiting: number;
  experiment: ExperimentSummary;
  lessonNoteApproved: boolean;
  lessonNoteId: null | string | undefined;
  made: number;
  noteApproved: boolean;
  noteBuildStarted: boolean;
  noteReady: boolean;
  planApproved: boolean;
  planAuthored: boolean;
  someSubmitted: boolean;
};

const prepFacts = (
  experiment: ExperimentSummary,
  { made, awaiting }: StudentNoteProgress,
  assessment: Assessment,
): PrepFacts => {
  const { readiness } = experiment;
  return {
    experiment,
    assessment,
    made,
    awaiting,
    planAuthored: Boolean(experiment.plan_version_id),
    planApproved: Boolean(experiment.baseline_approved_by),
    lessonNoteId: readiness.lesson_note_artefact_id,
    lessonNoteApproved: Boolean(readiness.lesson_note_approved),
    noteReady: readiness.base_pack_ready,
    noteApproved: Boolean(readiness.base_pack_approved),
    someSubmitted: readiness.learner_evidence_ready,
    // Whether the class revision note's background build has been kicked off.
    noteBuildStarted: experiment.h1_summary.execution_count > 0,
  };
};

/** A step is done, or current once its predecessor is done, or upcoming. */
const afterwards = (isDone: boolean, predecessorDone: boolean): LessonPrepStatus => {
  if (isDone) {
    return "done";
  }
  return predecessorDone ? "current" : "upcoming";
};

const classNoteStatus = (facts: PrepFacts): LessonPrepStatus => {
  if (facts.noteReady) {
    return "done";
  }
  if (!facts.planApproved || !facts.lessonNoteApproved) {
    return "upcoming";
  }
  return facts.noteBuildStarted ? "auto" : "current";
};

const planAndNoteSteps = (facts: PrepFacts): LessonPrepStep[] => {
  const { experiment, lessonNoteId } = facts;
  const { readiness } = experiment;
  const planReviewHref = `/app/experiment-plans/${experiment.experiment_id}/plan`;
  const noteReviewHref = readiness.base_pack_artefact_id
    ? `/app/pack-reviews/${readiness.base_pack_artefact_id}`
    : undefined;
  const hasLessonNote = Boolean(lessonNoteId);
  return [
    {
      title: "Set up the lesson plan",
      detail: "Author the plan for this lesson.",
      status: facts.planAuthored ? "done" : "current",
    },
    {
      title: "Review & accept the lesson plan",
      detail: "Read the draft through, refine it, and accept it when you're satisfied.",
      status: afterwards(facts.planApproved, facts.planAuthored),
      href: facts.planAuthored && !facts.planApproved ? planReviewHref : undefined,
    },
    {
      title: "Create the lesson note",
      detail: "Generate the note for each step of your accepted plan: what you teach in it.",
      status: afterwards(hasLessonNote, facts.planApproved),
    },
    {
      title: "Review & accept the lesson note",
      detail: "Read it through, refine it, and accept it. The class revision note is built from it.",
      status: afterwards(facts.lessonNoteApproved, hasLessonNote),
      href: hasLessonNote && !facts.lessonNoteApproved ? `/app/content/${lessonNoteId}` : undefined,
    },
    {
      title: "Create the class revision note",
      detail: "Generate the revision note for your class from your accepted plan and lesson note.",
      status: classNoteStatus(facts),
    },
    {
      title: "Review & accept the revision note",
      detail: "Read it through, compare it with your plan, refine if you'd like, and accept it.",
      status: afterwards(facts.noteApproved, facts.noteReady),
      href: facts.noteReady && !facts.noteApproved ? noteReviewHref : undefined,
    },
  ];
};

const draftNotesStatus = (facts: PrepFacts): LessonPrepStatus => {
  if (facts.made > 0) {
    return "done";
  }
  const started = facts.awaiting > 0 || facts.someSubmitted;
  return started ? "auto" : "upcoming";
};

const reviewNotesStatus = (facts: PrepFacts): LessonPrepStatus => {
  if (facts.awaiting > 0) {
    return "current";
  }
  return facts.made > 0 ? "done" : "upcoming";
};

const reviewNotesDetail = (awaiting: number): string =>
  awaiting > 0
    ? `${awaiting} awaiting you — read each one, ask for revisions if needed, and accept it before the student sees it.`
    : "Read each student's note, ask for revisions if needed, and accept it before they can see it.";

const assessmentAndNotesSteps = (facts: PrepFacts): LessonPrepStep[] => {
  const { assessment, awaiting } = facts;
  // A student's note is made from that student's answers, so once notes exist the students
  // have taken it.
  const notesExist = facts.made > 0 || awaiting > 0;
  return [
    {
      title: "Create the assessment",
      detail: "Generate a short assessment for your students from your accepted plan.",
      status: afterwards(assessment.ready, facts.planApproved),
    },
    {
      title: "Send the assessment to students",
      detail: "Release the assessment so your students can take it.",
      status: afterwards(assessment.sent, assessment.ready),
    },
    {
      title: "Students take the assessment",
      detail: "Students answer it — their results shape each one's personalised revision note.",
      status: afterwards(notesExist, facts.someSubmitted || assessment.sent),
    },
    {
      title: "Create each student's draft revision note",
      detail:
        "A personalised draft is created for each student once the class revision note is accepted and they have submitted the assessment.",
      status: draftNotesStatus(facts),
    },
    {
      title: "Review, revise & accept each student's note",
      detail: reviewNotesDetail(awaiting),
      status: reviewNotesStatus(facts),
      href: awaiting > 0 ? "/app/pack-reviews" : undefined,
    },
  ];
};

/**
 * Derive the teacher's lesson-preparation checklist for one lesson from its
 * readiness flags. Read-only: the research conditions (C0–C3) run in the
 * background and never surface here — the teacher only sees "prepare the lesson
 * material" steps. Some steps are still automatic today (marked `auto`); those
 * are candidates to become explicit manual actions later.
 */
export function buildLessonPrepSteps(
  experiment: ExperimentSummary,
  studentNotes: StudentNoteProgress = { made: 0, awaiting: 0 },
  assessment: Assessment = { ready: false, sent: false },
): LessonPrepStep[] {
  const facts = prepFacts(experiment, studentNotes, assessment);
  return [...planAndNoteSteps(facts), ...assessmentAndNotesSteps(facts)];
}

/** Compact summary of a lesson's prep progress, for the lessons list. */
export type LessonPrepSummary = {
  current?: LessonPrepStep;
  doneCount: number;
  total: number;
};

/**
 * Reduce a lesson's steps to a one-line summary: how many are done and which
 * step the teacher is on now (the first `current`, else the first `auto`).
 */
export function summariseLessonPrep(steps: LessonPrepStep[]): LessonPrepSummary {
  const doneCount = steps.filter((step) => step.status === "done").length;
  const current = steps.find((step) => step.status === "current") ?? steps.find((step) => step.status === "auto");
  return { doneCount, total: steps.length, current };
}
