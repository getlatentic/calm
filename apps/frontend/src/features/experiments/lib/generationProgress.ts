import type { SyntheticProgressEvent } from "./experiments";

const IDLE_MESSAGE = "Working… live per-condition updates appear here.";

export type ProgressView = {
  hasBar: boolean;
  barWidth: string;
  countLabel: string;
  message: string;
};

/** What the live progress strip shows for the latest progress event, if any. */
export function progressView(progress: SyntheticProgressEvent | null | undefined): ProgressView {
  const total = progress?.total;
  const done = progress?.done ?? 0;
  return {
    hasBar: Boolean(total),
    barWidth: total ? `${Math.round((done / total) * 100)}%` : "0%",
    countLabel: total ? `${done} / ${total} · ` : "",
    message: progress?.message ?? IDLE_MESSAGE,
  };
}
