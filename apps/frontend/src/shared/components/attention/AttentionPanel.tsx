import type { SessionState } from "@calm/attention";

import { CameraIcon, PauseIcon, PlayIcon, SproutIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

import {
  PanelActions,
  PanelIcon,
  PanelLayout,
  PanelStatus,
  PanelSummary,
  PanelText,
  PanelTitle,
} from "./AttentionParts";
import { panelView } from "./panelView";

const GLYPH = { camera: CameraIcon, sprout: SproutIcon } as const;

export type PanelHandlers = {
  onFinish: () => void;
  onPause: () => void;
  onResume: () => void;
  onReview: () => void;
  onSetup: () => void;
};

/**
 * Where the learner starts, pauses and ends learning support. Support is off until they set it up,
 * and what it is doing is always in view: whether it is on, and whether the camera is running.
 */
export function AttentionPanel({ state, handlers }: { handlers: PanelHandlers; state: SessionState }) {
  const { onSetup, onPause, onResume, onFinish, onReview } = handlers;
  const view = panelView(state);
  const Glyph = GLYPH[view.glyph];
  const ToggleIcon = view.paused ? PlayIcon : PauseIcon;
  const toggleLabel = view.paused ? "Resume" : "Pause";
  const toggleSupport = view.paused ? onResume : onPause;
  return (
    <PanelLayout>
      <PanelSummary>
        <PanelIcon active={view.active}>
          <Glyph className="size-4" />
        </PanelIcon>
        <PanelText>
          <PanelTitle>Learning support</PanelTitle>
          <PanelStatus>{view.status}</PanelStatus>
        </PanelText>
      </PanelSummary>
      <PanelActions>
        {view.showSetup && (
          <Button size="sm" onClick={onSetup}>
            Set up
          </Button>
        )}
        {view.showPause && (
          <Button size="sm" variant="ghost" onClick={toggleSupport}>
            <ToggleIcon />
            {toggleLabel}
          </Button>
        )}
        {view.showFinish && (
          <Button size="sm" variant="outline" onClick={onFinish}>
            End session
          </Button>
        )}
        {view.showReview && (
          <Button size="sm" variant="outline" onClick={onReview}>
            See summary
          </Button>
        )}
      </PanelActions>
    </PanelLayout>
  );
}
