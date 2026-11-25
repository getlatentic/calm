import { Button } from "@/shared/components/ui/button";

interface Props {
  /** The guided demo offers recorded gaze as the one next step; otherwise the camera is offered too. */
  guided: boolean;
  onRecordedGaze: () => void;
  onCamera: () => void;
  onDecline: () => void;
}

/**
 * The attention helper, offered in the chat once the note is ready: what it does in one sentence,
 * and how to start it. It is optional, and declining changes nothing about the note.
 */
export function HelperOffer({ guided, onRecordedGaze, onCamera, onDecline }: Props) {
  return (
    <section aria-label="Attention helper" data-testid="helper-offer" className="grid gap-3 rounded-2xl border border-accent/60 bg-surface p-4">
      <div className="grid gap-1">
        <p className="text-[15px] font-semibold text-ink">Study with the attention helper?</p>
        <p className="text-sm text-ink-2">While you read, it checks whether you’re looking at your note. If you look away for a while, it can ask how it’s going.</p>
      </div>
      <div className="grid gap-2">
        <Button onClick={onRecordedGaze} data-testid="start-recorded-gaze">
          {guided ? "Start with recorded gaze" : "Try it with recorded gaze"}
        </Button>
        {guided ? null : (
          <Button variant="outline" onClick={onCamera}>
            Use my camera
          </Button>
        )}
        <Button variant="ghost" onClick={onDecline}>
          Continue without it
        </Button>
      </div>
      <p className="text-xs text-ink-2">{guided ? "Recorded gaze, so your camera stays off." : "Recorded gaze keeps your camera off. Camera use is for adults."}</p>
    </section>
  );
}
