import type { SyntheticLogEntry } from "../../hooks/useSyntheticLog";

import { connectionView, eventRowView } from "../liveEventRow";
import { Panel } from "./Panel";
import { MutedText } from "./Text";

/** Whether the live stream is open. */
export function ConnectionStatus({ connected }: { connected: boolean }) {
  const { dotClass, label } = connectionView(connected);
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`h-2.5 w-2.5 rounded-none ${dotClass}`} />
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

function EventRow({ entry }: { entry: SyntheticLogEntry }) {
  const { flowLabel, progress, messageClass, message } = eventRowView(entry);
  return (
    <li className="flex items-baseline gap-3">
      <span className="w-20 shrink-0 font-semibold text-primary">
        {flowLabel}
      </span>
      <span className="w-12 shrink-0 text-right text-muted-foreground">{progress}</span>
      <span className={messageClass}>{message}</span>
    </li>
  );
}

/** The events of the run so far, one line each. */
export function EventLog({ entries }: { entries: SyntheticLogEntry[] }) {
  return (
    <Panel
      cardClassName="max-h-[30rem] overflow-y-auto [--card-spacing:--spacing(3)]"
      className="text-xs"
    >
      <ul className="space-y-1">
        {entries.map((entry, index) => (
          <EventRow key={index} entry={entry} />
        ))}
      </ul>
    </Panel>
  );
}

/** The run's events, or a line saying none have arrived. */
export function ActivityLog({ entries }: { entries: SyntheticLogEntry[] }) {
  if (entries.length === 0) {
    return <MutedText className="py-6">No activity yet. Runs started on Test show here.</MutedText>;
  }
  return <EventLog entries={entries} />;
}
