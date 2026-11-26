import { EyeIcon } from "lucide-react";
import type { ReviewNoteSection } from "@calm/react";

import { Button } from "@/shared/components/ui/button";
import { sectionPreview } from "@/features/self-study/services/sectionPreview";

/**
 * Before the lesson starts: what it covers, one section per row, and below it focus support with
 * the one button that starts. The sections themselves open after Start.
 */
export function LessonStart({ steps, onStart }: { steps: readonly ReviewNoteSection[]; onStart: () => void }) {
  return (
    <div className="grid gap-5" data-testid="lesson-start">
      <section aria-labelledby="lesson-outline" className="grid gap-2.5">
        <h2 id="lesson-outline" className="text-xs font-semibold text-ink-2" data-enter="start">
          What you’ll study
        </h2>
        <ol className="grid gap-2.5">
          {steps.map((step, index) => {
            const preview = sectionPreview(step);
            return (
              <li key={step.step_id} className="flex gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5" data-enter="start">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold text-ink-2" aria-hidden>
                  {index + 1}
                </span>
                <span className="grid gap-0.5">
                  <span className="font-semibold text-ink">{step.title ?? `Section ${index + 1}`}</span>
                  {preview !== null ? <span className="text-sm text-ink-2">{preview}</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      <section aria-labelledby="focus-support" className="grid justify-items-start gap-3 rounded-2xl border border-accent/25 bg-accent-soft p-5" data-enter="start">
        <h2 id="focus-support" className="flex items-center gap-2.5 font-semibold text-ink">
          <span className="grid size-8 place-items-center rounded-full bg-surface text-accent-deep" aria-hidden>
            <EyeIcon className="size-4" />
          </span>
          Focus support
        </h2>
        <p className="text-sm text-ink-2">Stay focused while you study. Turn on eye tracking, and if you look away from the lesson for a while, you’ll get a check-in.</p>
        <Button onClick={onStart} data-testid="start-lesson">
          Start the lesson
        </Button>
      </section>
    </div>
  );
}
