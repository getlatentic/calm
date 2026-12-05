import { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { RatingBandModel } from "./h2StepModels";

function BandHeader({ band }: { band: RatingBandModel }) {
  const prompt = band.isRevealed
    ? "Score each candidate independently."
    : "Read every candidate version above first, then reveal the scoring controls.";
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Section rating</h2>
        <p className="mt-0.5 text-sm leading-6 text-muted-foreground">
          {prompt}
        </p>
      </div>
      <p className="text-xs font-medium text-primary">{band.status}</p>
    </header>
  );
}

function RevealPrompt({ onRateNow }: { onRateNow: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-none border border-dashed border-border bg-white px-4 py-4">
      <p className="text-sm leading-6 text-muted-foreground">
        Open the scoring controls when you are ready to judge this section.
      </p>
      <Button onClick={onRateNow} size="sm" type="button">
        Rate this section
      </Button>
    </div>
  );
}

function SkipWarning({ band }: { band: RatingBandModel }) {
  return (
    <div className="mb-4 rounded-none border border-border bg-muted px-4 py-3">
      <p className="text-sm leading-6 text-muted-foreground">
        This section is not fully rated yet. Rate it now or skip it and return before the final
        save.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={band.onRateNow} size="sm" type="button">
          Rate now
        </Button>
        <Button onClick={band.onSkipForNow} size="sm" type="button" variant="outline">
          Skip for now
        </Button>
      </div>
    </div>
  );
}

function StepButtons({ band }: { band: RatingBandModel }) {
  const cannotGoPrevious = !band.canGoPrevious;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button
        disabled={cannotGoPrevious}
        onClick={band.onPrevious}
        size="sm"
        type="button"
        variant="outline"
      >
        Previous
      </Button>
      <Button onClick={band.onNext} size="sm" type="button">
        {band.nextLabel}
      </Button>
    </div>
  );
}

/** The scoring area under the candidate versions: hidden until revealed, with step controls. */
export function H2RatingBand({ band, children }: { band: RatingBandModel; children: ReactNode }) {
  const showRevealPrompt = !band.isRevealed;
  return (
    <section className="rounded-none border border-border bg-muted">
      <BandHeader band={band} />
      <div className="p-4">
        {band.isRevealed && <div className="grid gap-3 md:grid-cols-2">{children}</div>}
        {showRevealPrompt && <RevealPrompt onRateNow={band.onRateNow} />}
      </div>
      <footer className="border-t border-border bg-card px-4 py-4">
        {band.showWarning && <SkipWarning band={band} />}
        <StepButtons band={band} />
      </footer>
    </section>
  );
}

/** One candidate's rating strip with its label and progress line. */
export function RatingGroup({
  title,
  status,
  children,
}: {
  title: string;
  status: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2 rounded-none border border-border bg-card p-3">
      <div className="space-y-1">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{title}</h3>
        <p className="text-xs leading-5 text-muted-foreground">
          Score {title}&apos;s version of this section.
        </p>
        <p className="text-[11px] font-medium text-primary">{status}</p>
      </div>
      {children}
    </div>
  );
}
