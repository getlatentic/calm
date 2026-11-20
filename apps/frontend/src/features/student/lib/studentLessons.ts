import type { SubjectSyllabus, SyllabusLesson } from "../hooks/useStudentSyllabus";

export type StudentSummary = {
  student_id: string;
  full_name: string;
  grade: string;
  track: string;
  class_id?: string | null;
  class_name?: string | null;
  field_of_study?: string | null;
  language_level?: string | null;
  pace_preference?: string | null;
  time_budget_minutes?: number | null;
};

export type ArtefactSummary = {
  artefact_id: string;
  plan_version_id: string;
  student_id?: string | null;
  subject?: string | null;
  track?: string | null;
  grade?: string | null;
  term?: string | null;
  week?: number | null;
  topic?: string | null;
  subtopic?: string | null;
  created_at?: string | null;
};

/** Raw per-student pack artefact from the API (the student endpoint returns approved-only). */
export type StudentPackResponse = {
  artefact_id: string;
  plan_version_id: string;
  learner_id?: string | null;
  created_at?: string | null;
  manifest?: {
    subject?: string | null;
    track?: string | null;
    grade?: string | null;
    term?: string | null;
    week?: number | null;
    topic?: string | null;
    subtopic?: string | null;
  } | null;
};

/** Flatten an approved pack artefact into the summary the lesson list renders. */
export const artefactResponseToSummary = (pack: StudentPackResponse): ArtefactSummary => ({
  artefact_id: pack.artefact_id,
  plan_version_id: pack.plan_version_id,
  student_id: pack.learner_id ?? null,
  subject: pack.manifest?.subject ?? null,
  track: pack.manifest?.track ?? null,
  grade: pack.manifest?.grade ?? null,
  term: pack.manifest?.term ?? null,
  week: pack.manifest?.week ?? null,
  topic: pack.manifest?.topic ?? null,
  subtopic: pack.manifest?.subtopic ?? null,
  created_at: pack.created_at ?? null,
});

export const buildStudentLabel = (student: StudentSummary) => {
  const parts = [student.full_name, student.grade].filter(Boolean);
  const track = student.track ? `(${student.track})` : "";
  return `${parts.join(" · ")} ${track}`.trim();
};

export const formatSubject = (subject?: string | null) => subject || "General studies";

export const formatArtefactTitle = (artefact: ArtefactSummary) =>
  artefact.topic || artefact.subtopic || "Lesson preview";

export const formatArtefactSubtitle = (artefact: ArtefactSummary) => {
  if (artefact.subtopic && artefact.topic && artefact.subtopic !== artefact.topic) {
    return artefact.subtopic;
  }
  return artefact.term ? `${artefact.term}` : "";
};

export const formatTermWeek = (artefact: ArtefactSummary) => {
  const term = artefact.term ? artefact.term : "Term";
  const week = artefact.week ? `Week ${artefact.week}` : "Week";
  return `${term} · ${week}`;
};

export const sortArtefactsByCreatedAt = (artefacts: ArtefactSummary[]) =>
  [...artefacts].sort((a, b) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bTime - aTime;
  });


/** What a learner sees first: one lesson to act on, the notes to read, and older tests set aside. */
export type LearnerToday = {
  /** The newest open test, or, with none open, the newest revision note to read. */
  now: SyllabusLesson | null;
  notes: SyllabusLesson[];
  /** Open tests from before the newest: a learner who joins late starts with this week's. */
  earlier: SyllabusLesson[];
  /** They have not taken a test yet. */
  firstVisit: boolean;
};

const TAKEN = new Set(["generating", "awaiting_review", "ready"]);
const newestFirst = (a: SyllabusLesson, b: SyllabusLesson) => (b.week ?? 0) - (a.week ?? 0);

export function learnerToday(subjects: SubjectSyllabus[]): LearnerToday {
  const lessons = subjects.flatMap((subject) => subject.lessons);
  const open = lessons.filter((lesson) => lesson.status === "open").sort(newestFirst);
  const notes = lessons.filter((lesson) => lesson.status === "ready").sort(newestFirst);
  const now = open[0] ?? notes[0] ?? null;
  return {
    now,
    notes: notes.filter((lesson) => lesson !== now),
    earlier: open.slice(1),
    firstVisit: !lessons.some((lesson) => TAKEN.has(lesson.status)),
  };
}
