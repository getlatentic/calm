import { Button } from "@/shared/components/ui/button";
import type { Topic } from "@/features/self-study/api/selfStudy";

/**
 * The guided demo, the main way in for a first-time visitor: what it shows, that the gaze is
 * recorded so no camera is needed, and one button to start it on a lesson that is ready.
 */
export function DemoCard({ topic, busy, onStart }: { topic: Topic; busy: boolean; onStart: () => void }) {
  return (
    <section aria-labelledby="demo-title" className="grid gap-2" data-testid="demo-card">
      <p className="text-xs font-semibold text-ink-2">Interactive demo · 2 minutes</p>
      <div className="flex flex-col gap-4 rounded-2xl border-[1.5px] border-accent bg-accent-soft px-5 py-4 sm:flex-row sm:items-center">
        <div className="grid min-w-0 flex-1 gap-1">
          <h2 id="demo-title" className="text-base font-semibold text-ink">
            See the attention helper in action
          </h2>
          <p className="text-sm text-ink-2">
            Study {topic.title.toLowerCase()}, answer a check-in, try a strategy. Uses recorded gaze, so no camera is needed.
          </p>
        </div>
        <Button onClick={onStart} isLoading={busy} className="shrink-0" data-testid="start-guided-demo">
          Start guided demo
        </Button>
      </div>
    </section>
  );
}
