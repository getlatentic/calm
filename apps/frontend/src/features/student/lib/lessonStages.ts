import type { SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

export type StageState = "done" | "locked" | "now" | "waiting";

export type Stage = {
  action?: { href: string; label: string };
  detail: string;
  state: StageState;
  title: string;
};

const ASSESSMENT_TITLE = "Take the assessment";
const NOTE_TITLE = "Read your revision note";

function assessmentStage(lesson: SyllabusLesson): Stage {
  if (lesson.status === "not_released") {
    return {
      title: ASSESSMENT_TITLE,
      detail: "Your teacher hasn't released this assessment yet — check back soon.",
      state: "locked",
    };
  }
  if (lesson.status !== "open") {
    return { title: ASSESSMENT_TITLE, detail: "You've completed this assessment.", state: "done" };
  }
  return {
    title: ASSESSMENT_TITLE,
    detail: "A short multiple-choice check on this lesson.",
    state: "now",
    action: { href: `/learn/exit-assessment?plan_version_id=${lesson.versionId}`, label: "Take the assessment →" },
  };
}

function surveyState(status: SyllabusLesson["status"]): StageState {
  if (status === "open") {
    return "now";
  }
  return status === "not_released" ? "locked" : "done";
}

function noteStage(lesson: SyllabusLesson): Stage {
  if (lesson.status === "ready" && lesson.pack) {
    return {
      title: NOTE_TITLE,
      detail: "Your personalised revision note for this lesson is ready.",
      state: "now",
      action: { href: `/learn/pack-runner?artefact_id=${lesson.pack.artefact_id}`, label: "Read your revision note →" },
    };
  }
  if (lesson.status === "awaiting_review") {
    return {
      title: NOTE_TITLE,
      detail: "Your teacher is reviewing your note — it'll appear here once approved.",
      state: "waiting",
    };
  }
  if (lesson.status === "generating") {
    return { title: NOTE_TITLE, detail: "Your note is being prepared from your answers.", state: "waiting" };
  }
  return {
    title: NOTE_TITLE,
    detail: "Available once you've taken the assessment and your teacher approves your note.",
    state: "locked",
  };
}

/** Derive the three lesson stages (assessment → survey → revision note) from status. */
export function lessonStages(lesson: SyllabusLesson): Stage[] {
  const survey: Stage = {
    title: "Reflect with a quick survey",
    detail: "A few confidence & difficulty questions at the end of the assessment.",
    state: surveyState(lesson.status),
  };
  return [assessmentStage(lesson), survey, noteStage(lesson)];
}
