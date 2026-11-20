import { useEffect, useEffectEvent, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { isUnfinished, latestJob, type JobStatus } from "@/shared/api/jobs";

const POLL_MS = 2000;

/** The query key of the caller's latest job of `kind` for `subject`. */
export const followedJobKey = (kind: string, subject: string | null) =>
  ["job", kind, subject] as const;

/**
 * Follow the caller's latest job of `kind` for `subject`, so a page reloaded while its
 * generation runs still shows it running, and refreshes what it made once it ends.
 *
 * `onFinished` runs once, with the job, when a job this page saw unfinished comes to an end.
 */
export function useFollowJob(
  kind: string,
  subject: string | null,
  onFinished: (job: JobStatus | null) => void,
) {
  const query = useQuery({
    queryKey: followedJobKey(kind, subject),
    queryFn: () => latestJob(kind, subject as string),
    enabled: Boolean(subject),
    refetchInterval: (current) => (isUnfinished(current.state.data) ? POLL_MS : false),
  });
  const running = isUnfinished(query.data);
  const wasRunning = useRef(false);
  // Reads the job as it ends, without the effect waking on every poll.
  const finish = useEffectEvent(() => onFinished(query.data ?? null));

  useEffect(() => {
    if (wasRunning.current && !running) finish();
    wasRunning.current = running;
  }, [running]);

  return { job: query.data ?? null, running };
}
