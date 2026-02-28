export type PlanVersionSummary = {
  plan_id: string;
  version_id: string;
  session_id: string;
  subject: string;
  track: string;
  grade: string;
  term?: string | null;
  week?: number | null;
  day_index?: number | null;
  topic?: string | null;
  subtopic?: string | null;
  status: string;
  approved_at?: string | null;
  approved_by?: string | null;
};

export type StudentSummary = {
  student_id: string;
  full_name: string;
  grade: string;
  track: string;
  class_id?: string | null;
  field_of_study?: string | null;
};

export type BatchPersonalizationResponse = {
  batch_id: string;
  plan_version_id: string;
  job_count: number;
  student_ids: string[];
  job_ids: string[];
};

export type CompilerJobStatus = {
  job_id: string;
  plan_version_id: string;
  status: string;
  pack_id?: string | null;
  student_id?: string | null;
  program_id?: string | null;
  batch_id?: string | null;
  error_message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type LessonMetaItem = {
  label: string;
  value: string;
};

export type PaginatedStudentResponse = {
  data: StudentSummary[];
  total: number;
  page: number;
  page_size: number;
};

export const buildPlanVersionQuery = (versionId: string) =>
  `/plans/versions?version_id=${encodeURIComponent(versionId)}`;

export const selectPlanVersion = (
  versions: PlanVersionSummary[],
  versionId: string
) => versions.find((version) => version.version_id === versionId) ?? null;

export const resolveTrack = (plan: PlanVersionSummary | null) => {
  if (plan?.track) return plan.track;
  if (plan?.subject?.includes("Further")) return "Further";
  return plan?.subject ? "General" : "";
};

export const getLessonTitle = (plan: PlanVersionSummary | null) =>
  plan?.subtopic?.trim() || plan?.topic?.trim() || "Lesson";

export const getLessonSubtitle = (plan: PlanVersionSummary | null) => {
  const topic = plan?.topic?.trim();
  const subtopic = plan?.subtopic?.trim();
  if (!topic || !subtopic || topic === subtopic) return null;
  return topic;
};

export const getLessonMeta = (
  plan: PlanVersionSummary | null
): LessonMetaItem[] => {
  if (!plan) return [];
  const items: LessonMetaItem[] = [
    { label: "Subject", value: plan.subject || "—" },
    { label: "Class", value: plan.grade || "—" },
    { label: "Term", value: plan.term || "—" },
    { label: "Week", value: plan.week ? `Week ${plan.week}` : "—" },
  ];
  if (plan.day_index)
    items.push({ label: "Day", value: `Day ${plan.day_index}` });
  if (plan.track) items.push({ label: "Track", value: plan.track });
  return items;
};

export const getStudentScopeLabel = (
  plan: PlanVersionSummary | null,
  track: string
) => {
  const parts: string[] = [];
  if (plan?.grade) parts.push(plan.grade);
  if (track) parts.push(`${track} track`);
  if (plan?.term) parts.push(plan.term);
  if (plan?.week) parts.push(`Week ${plan.week}`);
  return parts.length ? parts.join(" • ") : "All students";
};

export const buildStudentScopeQuery = (
  plan: PlanVersionSummary | null,
  track: string,
  pageSize: number = 100
) => {
  const params = new URLSearchParams();
  if (plan?.grade) params.set("grade", plan.grade);
  if (track) params.set("track", track);
  if (pageSize) params.set("page_size", pageSize.toString());
  return params.toString();
};

export const summarizeJobs = (jobs: CompilerJobStatus[]) => {
  const summary = {
    total: jobs.length,
    queued: 0,
    running: 0,
    succeeded: 0,
    failed: 0,
  };
  jobs.forEach((job) => {
    const status = job.status?.toLowerCase();
    if (status === "queued") summary.queued += 1;
    else if (status === "running") summary.running += 1;
    else if (status === "succeeded") summary.succeeded += 1;
    else if (status === "failed") summary.failed += 1;
  });
  return summary;
};
