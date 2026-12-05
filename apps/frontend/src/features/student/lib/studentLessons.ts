import type { SubjectSyllabus, SyllabusLesson } from "./syllabus";

export type StudentSummary = {
  class_id?: null | string;
  class_name?: null | string;
  field_of_study?: null | string;
  full_name: string;
  grade: string;
  language_level?: null | string;
  pace_preference?: null | string;
  student_id: string;
  time_budget_minutes?: null | number;
  track: string;
};

export type ArtefactSummary = {
  artefact_id: string;
  created_at?: null | string;
  grade?: null | string;
  plan_version_id: string;
  student_id?: null | string;
  subject?: null | string;
  subtopic?: null | string;
  term?: null | string;
  topic?: null | string;
  track?: null | string;
  week?: null | number;
};

/** Raw per-student pack artefact from the API (the student endpoint returns approved-only). */
export type StudentPackResponse = {
  artefact_id: string;
  created_at?: null | string;
  learner_id?: null | string;
  manifest?: null | {
    grade?: null | string;
    subject?: null | string;
    subtopic?: null | string;
    term?: null | string;
    topic?: null | string;
    track?: null | string;
    week?: null | number;
  };
  plan_version_id: string;
};

const orNull = <T>(value: null | T | undefined): null | T => value ?? null;

/** Flatten an approved pack artefact into the summary the lesson list renders. */
export const artefactResponseToSummary = (pack: StudentPackResponse): ArtefactSummary => {
  const manifest = pack.manifest ?? {};
  return {
    artefact_id: pack.artefact_id,
    plan_version_id: pack.plan_version_id,
    student_id: orNull(pack.learner_id),
    subject: orNull(manifest.subject),
    track: orNull(manifest.track),
    grade: orNull(manifest.grade),
    term: orNull(manifest.term),
    week: orNull(manifest.week),
    topic: orNull(manifest.topic),
    subtopic: orNull(manifest.subtopic),
    created_at: orNull(pack.created_at),
  };
};

export const buildStudentLabel = (student: StudentSummary) => {
  const parts = [student.full_name, student.grade].filter(Boolean);
  const track = student.track ? `(${student.track})` : "";
  return `${parts.join(" · ")} ${track}`.trim();
};

export const formatSubject = (subject?: null | string) => subject || "General studies";

export const formatArtefactTitle = (artefact: ArtefactSummary) =>
  artefact.topic || artefact.subtopic || "Lesson preview";

export const formatArtefactSubtitle = (artefact: ArtefactSummary) => {
  if (artefact.subtopic && artefact.topic && artefact.subtopic !== artefact.topic) {
    return artefact.subtopic;
  }
  return artefact.term ? artefact.term : "";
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
  /** Open tests from before the newest: a learner who joins late starts with this week's. */
  earlier: SyllabusLesson[];
  /** They have not taken a test yet. */
  firstVisit: boolean;
  notes: SyllabusLesson[];
  /** The newest open test, or, with none open, the newest revision note to read. */
  now: null | SyllabusLesson;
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
