import type { JobStatus } from "@/shared/api/jobs";

/**
 * The technical reason a draft failed, without the exception's class name or the tool-call
 * wrapper the agent puts round a tool's own error: what is left says what went wrong.
 */
export function failureText(raw: string): string {
  return raw
    .replace(/^\s*[A-Z]\w*(?:Error|Exception):\s*/, "")
    .replace(/Error executing tool \w+:\s*/g, "")
    .trim();
}

/** Enough of a job's id to find it: its kind prefix and the first eight characters after. */
const shortId = (jobId: string) => jobId.replace(/^([A-Z]+-[0-9a-f]{8})[0-9a-f]+$/, "$1");

const AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The job a failure came from, as a line to quote when reporting it; null without one. */
export function failureReference(job: null | Pick<JobStatus, "created_at" | "finished_at" | "job_id">): null | string {
  if (!job) {
    return null;
  }
  const at = job.finished_at ?? job.created_at;
  const ref = `Ref ${shortId(job.job_id)}`;
  return at ? `${ref} · ${AT.format(new Date(at))}` : ref;
}
