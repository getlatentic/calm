import type { SessionState } from "@calm/attention";
import { PauseIcon, PlayIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { CheckinCue, Count, FocusPanel, OffNotice, SourceLabel, Spacer, StatusDot, StatusRow, StatusText, TextButton, TrailBar, TrailBox, TrailEnd, TrailLegend, TrailNote, TrailSlot } from "./GazeParts";
import { SLOT_COLOUR, gazePanelView, type GazeControls, type TrailView } from "@/features/self-study/services/gazePanelView";

type Gaze = {
  state: SessionState;
  /** How long gaze must be mostly away before a check-in may be offered. */
  dwellMs: number;
  /** Finished check-ins the learner has not yet looked at in the session data. */
  unseen: number;
};

export type GazeActions = {
  onOpenData: () => void;
  /** Opens the choice of how to track gaze again, after the learner studied without it. */
  onTurnOn: () => void;
  onPause: () => void;
  onResume: () => void;
  /** Ends focus support for this lesson: the camera goes off and no more check-ins come. */
  onStop: () => void;
  /** Opens the chat at the waiting check-in. */
  onShowCheckin: () => void;
};

type Props = {
  gaze: Gaze;
  actions: GazeActions;
}

/**
 * Pausing is a button of its own, named for what it does: with the camera it turns the camera off.
 * Stop and the session data stay as links.
 */
function Controls({ controls, actions }: { controls: GazeControls; actions: GazeActions }) {
  const { pause } = controls;
  const onTogglePause = pause?.paused ? actions.onResume : actions.onPause;
  const PauseIconView = pause?.paused ? PlayIcon : PauseIcon;
  return (
    <>
      {pause && (
        <Button variant="outline" size="sm" onClick={onTogglePause} data-testid="pause-helper">
          <PauseIconView aria-hidden />
          {pause.label}
        </Button>
      )}
      {controls.canStop && (
        <TextButton onClick={actions.onStop} testId="stop-helper">
          Stop
        </TextButton>
      )}
      <TextButton onClick={actions.onOpenData} testId="open-session-data">
        {controls.dataLabel}
      </TextButton>
    </>
  );
}

/** The last half-minute read left to right, each colour named with its seconds beside the strip. */
function Trail({ trail }: { trail: TrailView }) {
  return (
    <TrailBox>
      <TrailBar dimmed={trail.dimmed}>
        {trail.colours.map((colour, index) => (
          <TrailSlot key={index} colour={colour} />
        ))}
      </TrailBar>
      <TrailLegend>
        <TrailEnd>{trail.span} s ago</TrailEnd>
        <Count colour={SLOT_COLOUR.on} label="On the lesson" seconds={trail.onLessonSeconds} />
        <Count colour={SLOT_COLOUR.away} label="Looking away" seconds={trail.awaySeconds} />
        <Count colour={SLOT_COLOUR.unknown} label="Not sure" seconds={trail.unsureSeconds} />
        <Spacer />
        <TrailEnd>now</TrailEnd>
      </TrailLegend>
      <TrailNote>{trail.note}</TrailNote>
    </TrailBox>
  );
}

/**
 * Where focus support thinks the learner is looking, above the lesson: the state now, the last
 * half-minute as a strip with the seconds in each colour, and the controls. Gaze is an estimate,
 * so a stretch it cannot judge is "not sure", never away.
 */
export function GazePanel({ gaze, actions }: Props) {
  const view = gazePanelView(gaze.state, gaze.unseen, gaze.dwellMs);
  return (
    <FocusPanel>
      <StatusRow>
        <StatusDot colour={view.look.dot} />
        <StatusText>{view.look.label}</StatusText>
        <Spacer />
        {view.source && <SourceLabel>{view.source}</SourceLabel>}
        {view.controls && <Controls controls={view.controls} actions={actions} />}
      </StatusRow>
      {view.offNotice && (
        <OffNotice>
          No check-ins while it’s off.
          <TextButton onClick={actions.onTurnOn} testId="turn-on-focus">
            Turn on focus support
          </TextButton>
        </OffNotice>
      )}
      {view.trail && <Trail trail={view.trail} />}
      {view.checkinCue && <CheckinCue onClick={actions.onShowCheckin} />}
    </FocusPanel>
  );
}
