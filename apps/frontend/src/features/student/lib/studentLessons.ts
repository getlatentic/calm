export type StudentSummary = {
  student_id: string;
  full_name: string;
  grade: string;
  track: string;
  class_id?: string | null;
  field_of_study?: string | null;
  language_level?: string | null;
  pace_preference?: string | null;
  time_budget_minutes?: number | null;
};

export type StudyPackSummary = {
  pack_id: string;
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

export type SubjectFilterOption = {
  value: string;
  label: string;
  count: number;
};

export const buildStudentLabel = (student: StudentSummary) => {
  const parts = [student.full_name, student.grade].filter(Boolean);
  const track = student.track ? `(${student.track})` : "";
  return `${parts.join(" · ")} ${track}`.trim();
};

export const summarizeStudentContext = (student: StudentSummary) => {
  const context: { label: string; value: string }[] = [];
  if (student.grade) context.push({ label: "Grade", value: student.grade });
  if (student.track) context.push({ label: "Track", value: student.track });
  if (student.class_id) context.push({ label: "Class", value: student.class_id });
  if (student.field_of_study) context.push({ label: "Field", value: student.field_of_study });
  return context;
};

export const formatSubject = (subject?: string | null) => subject || "General studies";

export const formatLessonTitle = (pack: StudyPackSummary) =>
  pack.topic || pack.subtopic || "Lesson preview";

export const formatLessonSubtitle = (pack: StudyPackSummary) => {
  if (pack.subtopic && pack.topic && pack.subtopic !== pack.topic) {
    return pack.subtopic;
  }
  return pack.term ? `${pack.term}` : "";
};

export const formatTermWeek = (pack: StudyPackSummary) => {
  const term = pack.term ? pack.term : "Term";
  const week = pack.week ? `Week ${pack.week}` : "Week";
  return `${term} · ${week}`;
};

export const sortPacksByCreatedAt = (packs: StudyPackSummary[]) =>
  [...packs].sort((a, b) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bTime - aTime;
  });

export const getSubjectOptions = (packs: StudyPackSummary[]) => {
  const counts = new Map<string, number>();
  packs.forEach((pack) => {
    const subject = formatSubject(pack.subject);
    counts.set(subject, (counts.get(subject) ?? 0) + 1);
  });
  const options = Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([subject, count]) => ({ value: subject, label: subject, count }));
  return [{ value: "all", label: "All subjects", count: packs.length }, ...options];
};

export const filterPacksBySubject = (packs: StudyPackSummary[], subject: string) => {
  if (subject === "all") return packs;
  return packs.filter((pack) => formatSubject(pack.subject) === subject);
};
