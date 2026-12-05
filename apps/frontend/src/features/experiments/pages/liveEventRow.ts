import type { SyntheticLogEntry } from "../hooks/useSyntheticLog";

const FLOW_LABEL: Record<string, string> = {
  generation: "generation",
  teacher_review: "teacher",
  students: "students",
  ratings: "ratings",
  loop: "loop",
};

export type EventRowView = {
  flowLabel: string;
  progress: string;
  messageClass: string;
  message: string;
};

/** The three columns of one line of the live event log. */
export function eventRowView(entry: SyntheticLogEntry): EventRowView {
  return {
    flowLabel: FLOW_LABEL[entry.flow] ?? entry.flow,
    progress: entry.total ? `${entry.done ?? 0}/${entry.total}` : entry.type,
    messageClass: entry.type === "error" ? "text-destructive" : "text-foreground",
    message: entry.message ?? entry.type,
  };
}

const CONNECTION = {
  open: { dotClass: "animate-pulse bg-success", label: "Streaming" },
  connecting: { dotClass: "bg-border", label: "Connecting…" },
} as const;

/** The dot class and label of the live stream's connection state. */
export function connectionView(connected: boolean) {
  return connected ? CONNECTION.open : CONNECTION.connecting;
}
