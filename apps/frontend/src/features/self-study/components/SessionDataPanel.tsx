import type { AnySessionEvent, LessonManifest } from "@calm/attention";

import { forwardRef } from "react";

import { sessionDataView } from "@/features/self-study/services/sessionDataView";

import { Caveat, DataHeader, DataPanel, EventLog, Story } from "./SessionDataParts";
import { HintText } from "./Text";

type Props = {
  events: readonly AnySessionEvent[];
  manifest: LessonManifest;
  onClose: () => void;
  onDownload: () => void;
  replay: boolean;
};

/**
 * How the helper decided, for anyone checking it: each check-in as the loop ran (observed,
 * decided, reflected, chose and acted, afterwards), with the raw event log one click away. The
 * caveat comes first: gaze is an estimate, and a recording cannot show that a strategy worked.
 */
export const SessionDataPanel = forwardRef<HTMLElement, Props>(
  ({ events, manifest, replay, onDownload, onClose }, ref) => {
    const view = sessionDataView(events, manifest, replay);
    return (
      <DataPanel ref={ref}>
        <DataHeader onClose={onClose} />
        <Caveat body={view.caveat.body} title={view.caveat.title} />
        {view.noCheckinsYet && <HintText>No check-ins yet. They appear here as they happen.</HintText>}
        {view.stories.map(({ story, number }) => (
          <Story key={story.id} number={number} story={story} />
        ))}
        <EventLog events={events} origin={view.origin} onDownload={onDownload} />
      </DataPanel>
    );
  },
);
