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

const AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The job a failure came from, as a line to quote when reporting it; null without one. */
export function failureReference(job: Pick<JobStatus, "job_id" | "finished_at" | "created_at"> | null): string | null {
  if (!job) return null;
  const at = job.finished_at ?? job.created_at;
  return at ? `Ref ${job.job_id} · ${AT.format(new Date(at))}` : `Ref ${job.job_id}`;
}
