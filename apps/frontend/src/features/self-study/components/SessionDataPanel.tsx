import { forwardRef } from "react";
import type { AnySessionEvent, LessonManifest } from "@calm/attention";

import { sessionDataView } from "@/features/self-study/services/sessionDataView";

import { Caveat, DataHeader, DataPanel, EventLog, Story } from "./SessionDataParts";
import { HintText } from "./Text";

type Props = {
  events: readonly AnySessionEvent[];
  manifest: LessonManifest;
  replay: boolean;
  onDownload: () => void;
  onClose: () => void;
}

/**
 * How the helper decided, for anyone checking it: each check-in as the loop ran (observed,
 * decided, reflected, chose and acted, afterwards), with the raw event log one click away. The
 * caveat comes first: gaze is an estimate, and a recording cannot show that a strategy worked.
 */
export const SessionDataPanel = forwardRef<HTMLElement, Props>(({ events, manifest, replay, onDownload, onClose }, ref) => {
  const view = sessionDataView(events, manifest, replay);
  return (
    <DataPanel ref={ref}>
      <DataHeader onClose={onClose} />
      <Caveat title={view.caveat.title} body={view.caveat.body} />
      {view.noCheckinsYet && <HintText>No check-ins yet. They appear here as they happen.</HintText>}
      {view.stories.map(({ story, number }) => (
        <Story key={story.id} story={story} number={number} />
      ))}
      <EventLog events={events} origin={view.origin} onDownload={onDownload} />
    </DataPanel>
  );
});
