import { CameraIcon, EyeIcon, PlayIcon, SproutIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

const STEPS = [
  "It follows where your eyes are on the note.",
  "If they drift away, it checks in and asks what you were thinking.",
  "You choose what helps: reread, practise, or carry on.",
] as const;

interface Props {
  onSampleGaze: () => void;
  onCamera: () => void;
  onDismiss: () => void;
}

/**
 * The attention helper introduced in full when the note opens: what it does in three lines, and a
 * one-click way to watch it work on sample gaze before trusting it with a camera.
 */
export function SupportIntro({ onSampleGaze, onCamera, onDismiss }: Props) {
  return (
    <section aria-label="Attention helper" data-testid="support-intro" className="grid gap-3.5 rounded-2xl border border-accent/30 bg-accent-soft p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-accent-deep" aria-hidden>
          <SproutIcon className="size-4.5" />
        </span>
        <div className="leading-tight">
          <p className="font-semibold text-ink">Study with the attention helper</p>
          <p className="text-xs text-ink-2">Optional. It notices drift and helps you get back.</p>
        </div>
      </div>
      <ol className="grid gap-1.5">
        {STEPS.map((step) => (
          <li key={step} className="flex items-start gap-2 text-sm text-ink-2">
            <EyeIcon className="mt-0.5 size-3.5 shrink-0 text-accent-deep" aria-hidden />
            {step}
          </li>
        ))}
      </ol>
      <div className="grid gap-2">
        <Button onClick={onSampleGaze} data-testid="start-sample-gaze">
          <PlayIcon />
          Watch it with sample gaze
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onCamera}>
            <CameraIcon />
            Use my camera
          </Button>
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Not now
          </Button>
        </div>
      </div>
      <p className="text-xs text-ink-2">Sample gaze is a recording, not your camera. It looks away after a few seconds, and the check-in follows within half a minute.</p>
    </section>
  );
}
