import { ChevronRightIcon, Loader2Icon } from "lucide-react";

import type { Topic } from "@/features/self-study/api/selfStudy";
import { Button } from "@/shared/components/ui/button";

interface Props {
  /** The lessons to start from; the first three are offered. */
  topics: readonly Topic[];
  loading: boolean;
  /** The lesson being opened, while it opens. */
  opening: string | null;
  failed: boolean;
  onPick: (planVersionId: string) => void;
  onSkip: () => void;
}

const OFFERED = 3;

/**
 * The guided tour, the first thing on /try: the page behind is blurred, CALM says what it is in
 * one line, and picking a lesson is the start. Skip leaves the page as it is.
 */
export function TourCard({ topics, loading, opening, failed, onPick, onSkip }: Props) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/25 p-4 backdrop-blur-md" data-testid="tour-card">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="grid w-full max-w-[32rem] animate-in gap-4 rounded-3xl bg-surface p-6 shadow-2xl duration-300 fade-in slide-in-from-bottom-3 sm:p-7 motion-reduce:animate-none"
      >
        <p className="text-xs font-medium text-accent-deep">Research preview · Guided tour · 2 minutes</p>
        <h1 id="tour-title" className="text-2xl leading-tight font-semibold text-ink">
          CALM is a personalised learning tool which also tracks your focus.
        </h1>
        <p className="text-[15px] text-ink-2">It uses your live camera to track where on the lesson you’re looking. So when you gaze elsewhere for some time, you get a check-in.</p>
        <h2 className="text-xs font-semibold text-ink-2">Pick a lesson to start</h2>
        <div className="grid gap-2">
          {loading
            ? Array.from({ length: OFFERED }, (_, index) => <div key={index} className="h-[4.25rem] animate-pulse rounded-xl bg-sunken" aria-hidden />)
            : topics.slice(0, OFFERED).map((topic) => (
                <button
                  key={topic.plan_version_id}
                  type="button"
                  disabled={opening !== null}
                  onClick={() => onPick(topic.plan_version_id)}
                  data-testid="tour-lesson"
                  className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-left transition-colors outline-none hover:border-accent hover:bg-accent-soft focus-visible:ring-3 focus-visible:ring-accent/50 disabled:opacity-60"
                >
                  <span className="grid flex-1 gap-0.5">
                    <span className="font-semibold text-ink">{topic.title}</span>
                    {topic.grade || topic.subject ? <span className="text-xs text-faint">{[topic.grade, topic.subject].filter(Boolean).join(" · ")}</span> : null}
                  </span>
                  {opening === topic.plan_version_id ? (
                    <Loader2Icon className="size-4 animate-spin text-accent-deep" aria-label="Opening" />
                  ) : (
                    <ChevronRightIcon className="size-5 text-accent-deep" aria-hidden />
                  )}
                </button>
              ))}
        </div>
        {failed ? <p className="text-sm text-danger-ink">That lesson couldn’t be opened just now. Please try again.</p> : null}
        <Button variant="ghost" className="justify-self-start px-0 hover:bg-transparent" onClick={onSkip} data-testid="tour-skip">
          Skip, I’ll look around
        </Button>
      </section>
    </div>
  );
}
