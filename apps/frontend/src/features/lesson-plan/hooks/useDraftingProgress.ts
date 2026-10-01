import { useEffect, useState } from "react";

import { apiFetch } from "@/shared/api/client";

/** One thing the agent drafting a plan did. */
export type ProgressLine = { id: number; kind: string; text: string };

type DraftingProgress = { lines: ProgressLine[]; next: number };

const POLL_MS = 2000;
const KEPT = 8;

/** The lines already read with the fresh ones after them, newest last, none twice. */
export function appendLines(
  kept: ProgressLine[],
  fresh: ProgressLine[],
): ProgressLine[] {
  const seen = new Set(kept.map((line) => line.id));
  return [...kept, ...fresh.filter((line) => !seen.has(line.id))].slice(-KEPT);
}

/**
 * What the agent drafting a lesson's plan is doing, read now and then while `running`. Empty
 * when nothing is running, so a finished run's lines are never shown against the next.
 */
export function useDraftingProgress(
  sessionId: string | null | undefined,
  running: boolean,
): ProgressLine[] {
  const [lines, setLines] = useState<ProgressLine[]>([]);

  useEffect(() => {
    if (!running || !sessionId) return;
    const controller = new AbortController();
    let kept: ProgressLine[] = [];
    let after = 0;
    const read = async () => {
      try {
        const query = new URLSearchParams({
          session_id: sessionId,
          after: String(after),
        });
        const progress = await apiFetch<DraftingProgress>(
          `/artefacts/lesson-plans/drafting-progress?${query.toString()}`,
          { signal: controller.signal },
        );
        after = progress.next;
        kept = appendLines(kept, progress.lines);
        setLines(kept);
      } catch {
        // The next read tries again; the page already shows that the plan is being drafted.
      }
    };
    void read();
    const timer = setInterval(() => void read(), POLL_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [sessionId, running]);

  return running ? lines : [];
}
