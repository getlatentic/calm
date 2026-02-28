export type CompilerJobResponse = {
  job_id: string;
  plan_version_id: string;
  status: string;
  pack_id?: string | null;
  error_message?: string | null;
};

export type CompilerJobListResponse = {
  job_id: string;
  plan_version_id: string;
  status: string;
  pack_id?: string | null;
  student_id?: string | null;
  batch_id?: string | null;
  error_message?: string | null;
  created_at?: string | null;
};

export type CompilerJobStatusResponse = {
  job_id: string;
  plan_version_id: string;
  status: string;
  pack_id?: string | null;
  student_id?: string | null;
  batch_id?: string | null;
  error_message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type JobUpdatePayload = CompilerJobStatusResponse & { type?: string };

export const jobStatusFromResponse = (
  response: CompilerJobResponse
): CompilerJobStatusResponse => ({
  job_id: response.job_id,
  plan_version_id: response.plan_version_id,
  status: response.status,
  pack_id: response.pack_id ?? null,
  error_message: response.error_message ?? null,
  student_id: null,
  batch_id: null,
  created_at: null,
  updated_at: null,
});

export const mergeJobUpdate = <T extends { job_id: string }>(
  jobs: T[],
  update: T
) => {
  const next = jobs.slice();
  const index = next.findIndex((job) => job.job_id === update.job_id);
  if (index === -1) {
    next.unshift(update);
    return next;
  }
  next[index] = { ...next[index], ...update };
  return next;
};

const wsBaseUrl = (baseUrl: string) => {
  if (baseUrl.startsWith("https://")) return baseUrl.replace("https://", "wss://");
  if (baseUrl.startsWith("http://")) return baseUrl.replace("http://", "ws://");
  return baseUrl;
};

export const compilerJobsWsUrl = (
  baseUrl: string,
  planVersionId?: string | null
) => {
  const url = new URL(`${wsBaseUrl(baseUrl)}/compiler/ws/jobs`);
  if (planVersionId) {
    url.searchParams.set("plan_version_id", planVersionId);
  }
  return url.toString();
};

export const personalizationJobsWsUrl = (baseUrl: string, batchId: string) =>
  `${wsBaseUrl(baseUrl)}/personalization/ws/batches/${batchId}`;
