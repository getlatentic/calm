export type ArtefactJobResponse = {
  artefact_build_job_id: string;
  plan_version_id: string;
  status: string;
  artefact_id?: string | null;
  error_message?: string | null;
};

export type ArtefactJobListResponse = {
  artefact_build_job_id: string;
  plan_version_id: string;
  status: string;
  artefact_id?: string | null;
  student_id?: string | null;
  batch_id?: string | null;
  error_message?: string | null;
  created_at?: string | null;
};

export type ArtefactJobStatusResponse = {
  artefact_build_job_id: string;
  plan_version_id: string;
  status: string;
  artefact_id?: string | null;
  student_id?: string | null;
  batch_id?: string | null;
  error_message?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type JobUpdatePayload = ArtefactJobStatusResponse & { type?: string };

export const jobStatusFromResponse = (
  response: ArtefactJobResponse
): ArtefactJobStatusResponse => ({
  artefact_build_job_id: response.artefact_build_job_id,
  plan_version_id: response.plan_version_id,
  status: response.status,
  artefact_id: response.artefact_id ?? null,
  error_message: response.error_message ?? null,
  student_id: null,
  batch_id: null,
  created_at: null,
  updated_at: null,
});

export const mergeJobUpdate = <T extends { artefact_build_job_id: string }>(
  jobs: T[],
  update: T
) => {
  const next = jobs.slice();
  const index = next.findIndex(
    (job) => job.artefact_build_job_id === update.artefact_build_job_id
  );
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

export const artefactJobsWsUrl = (
  baseUrl: string,
  planVersionId?: string | null,
  batchId?: string | null
) => {
  const url = new URL(`${wsBaseUrl(baseUrl)}/artefacts/post-class-review-packs/jobs/ws`);
  if (planVersionId) {
    url.searchParams.set("plan_version_id", planVersionId);
  }
  if (batchId) {
    url.searchParams.set("batch_id", batchId);
  }
  return url.toString();
};

export const reviewPackJobsWsUrl = (
  baseUrl: string,
  batchId: string
) => `${wsBaseUrl(baseUrl)}/artefacts/post-class-review-packs/jobs/ws?batch_id=${batchId}`;
