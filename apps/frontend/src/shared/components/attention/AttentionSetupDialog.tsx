import { ChevronRightIcon, EyeIcon, HandIcon, ShieldCheckIcon, SproutIcon } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import type { CameraSetup } from "@/shared/hooks/attention/useCameraSetup";

import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import type { SetupReady } from "./setupCopy";

import { DialogIcon, PromiseItem, PromiseList, RecordedGazeChoice, SummaryLine } from "./AttentionParts";
import { CameraStep } from "./CameraStep";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { setupView } from "./setupView";

export type SetupActions = {
  onCalibrate: () => void;
  onCancel: () => void;
  onRecordedGaze: () => void;
  onRetryCamera: () => void;
  onSkipCamera: () => void;
  onStart: () => void;
  onUseCamera: () => void;
};

type SetupDialogState = {
  open: boolean;
  /** The camera is on and calibrated, recorded gaze is chosen, or the learner chose neither. */
  ready: null | SetupReady;
  setup: CameraSetup;
};

const PROMISES = [
  {
    icon: EyeIcon,
    text: "With the camera on, your browser estimates where you are looking and how your head is turned. Only those numbers are used, on this device.",
  },
  {
    icon: ShieldCheckIcon,
    text: "No picture or video is stored or sent anywhere. It never judges what you are thinking.",
  },
  { icon: HandIcon, text: "You choose what to do next, and you can pause or stop at any time." },
] as const;

/** The details behind the one-line promise, for anyone who wants them. */
function HowItWorks() {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group text-accent-deep inline-flex items-center gap-1 text-[13px] font-medium hover:underline">
        How it works
        <ChevronRightIcon aria-hidden className="size-3.5 transition-transform group-data-panel-open:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <PromiseList>
          {PROMISES.map(({ icon: Icon, text }) => (
            <PromiseItem key={text}>
              <Icon aria-hidden className="text-accent-deep mt-0.5 size-4 shrink-0" />
              {text}
            </PromiseItem>
          ))}
        </PromiseList>
      </CollapsibleContent>
    </Collapsible>
  );
}

function SetupHeader() {
  return (
    <DialogHeader className="items-start gap-3">
      <DialogIcon tone="accent">
        <SproutIcon className="size-5" />
      </DialogIcon>
      <DialogTitle className="text-lg leading-tight">Set up learning support</DialogTitle>
      <DialogDescription className="text-ink text-[15px]">
        Your camera checks where you’re looking. No video is saved.
      </DialogDescription>
    </DialogHeader>
  );
}

type SetupFooterProps = {
  actions: SetupActions;
  onUseCamera: () => void;
  view: ReturnType<typeof setupView>;
};

function SetupFooter({ view, actions, onUseCamera }: SetupFooterProps) {
  return (
    <DialogFooter>
      <Button variant="ghost" onClick={actions.onCancel}>
        Cancel
      </Button>
      {view.choosing && (
        <>
          <Button variant="outline" onClick={actions.onSkipCamera}>
            Continue without camera
          </Button>
          <Button data-testid="use-camera" onClick={onUseCamera}>
            Use my camera
          </Button>
        </>
      )}
      {view.failed && (
        <>
          <Button variant="outline" onClick={actions.onSkipCamera}>
            Continue without camera
          </Button>
          <Button onClick={actions.onRetryCamera}>Try again</Button>
        </>
      )}
      {view.isReady && <Button onClick={actions.onStart}>Start reading</Button>}
    </DialogFooter>
  );
}

/**
 * Opt-in setup for learning support. The learner chooses whether to use the camera at all, confirms
 * they are an adult before it is turned on, calibrates it, and starts. Without the camera the agent
 * still offers thought checks, support, breaks and suggestions; recorded gaze shows the camera path
 * with a labelled recording instead. The choice comes after one line; the details are behind "How
 * it works". "Use my camera" is never a dead button: pressed before the box is ticked, it points
 * to the box.
 */
export function AttentionSetupDialog({ open, setup, ready, actions }: SetupDialogState & { actions: SetupActions }) {
  const { control, setFocus } = useForm({ defaultValues: { adult: false } });
  const adult = useWatch({ control, name: "adult" });
  const [nudged, setNudged] = useState(false);
  const view = setupView({ open, step: setup.step, ready });
  const missingTick = nudged && !adult;
  const useCamera = () => {
    if (adult) {
      actions.onUseCamera();
      return;
    }
    setNudged(true);
    setFocus("adult");
  };
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      actions.onCancel();
    }
  };

  return (
    <Dialog open={view.dialogOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="attention-setup">
        <SetupHeader />

        {view.choosing && <HowItWorks />}

        {view.choosing && <ConsentCheckbox control={control} missing={missingTick} />}

        <CameraStep setup={setup} onCalibrate={actions.onCalibrate} />

        {view.isReady && <SummaryLine>{view.summary}</SummaryLine>}

        {view.choosing && (
          <RecordedGazeChoice
            detail="A recording looks away so you can see a check-in."
            title="No camera? Watch recorded gaze."
            onChoose={actions.onRecordedGaze}
          />
        )}

        <SetupFooter actions={actions} view={view} onUseCamera={useCamera} />
      </DialogContent>
    </Dialog>
  );
}
