import { useEffect, useState } from "react";

import { apiFetch } from "@/shared/api/client";

/** One thing the agent drafting a plan did. */
export type ProgressLine = { id: number; kind: string; text: string };

type DraftingProgress = { lines: ProgressLine[]; next: number };

const POLL_MS = 2000;
const KEPT = 8;

/** A step and how many times in a row the agent took it. */
export type Step = { id: number; text: string; times: number };

/** The lines as steps, a step the agent took again straight after itself counted once. */
export function stepsOf(lines: readonly { id: number; text: string }[]): Step[] {
  const steps: Step[] = [];
  for (const line of lines) {
    const last = steps[steps.length - 1];
    if (last?.text === line.text) last.times += 1;
    else steps.push({ id: line.id, text: line.text, times: 1 });
  }
  return steps;
}

/**
 * The lines already read with the fresh ones after them, newest last, none twice. A run that
 * starts is not a continuation of the one before, so what came before its start is dropped.
 */
export function appendLines(
  kept: ProgressLine[],
  fresh: ProgressLine[],
): ProgressLine[] {
  const seen = new Set(kept.map((line) => line.id));
  const added = fresh.filter((line) => !seen.has(line.id));
  const starts = added.map((line) => line.kind).lastIndexOf("start");
  const lines = starts < 0 ? [...kept, ...added] : added.slice(starts);
  return lines.slice(-KEPT);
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
