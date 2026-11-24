import { useState } from "react";

import { bandCopy } from "@/features/self-study/services/bands";

/** "Pitched for you", quietly: a three-step meter, the band's name, and the reason on request. */
export function PitchLine({ band, correct, total }: { band: string | null; correct: number | null; total: number | null }) {
  const [open, setOpen] = useState(false);
  const copy = bandCopy(band);
  if (!copy) return null;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[13px] text-ink-2">
          <span className="flex gap-1" aria-hidden>
            {[1, 2, 3].map((step) => (
              <span key={step} className={`h-1 w-5 rounded-full ${step <= copy.meter ? "bg-accent" : "bg-line-2"}`} />
            ))}
          </span>
          <span>
            Pitched for you: <span className="font-medium text-ink">{copy.label}</span>
          </span>
        </div>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="text-[13px] font-medium text-accent-deep underline underline-offset-2">
          Why this?
        </button>
      </div>
      {open ? (
        <p className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] text-ink-2">
          You got {correct ?? 0} of {total ?? 0} in the quick check, so this note is {copy.plan}
        </p>
      ) : null}
    </div>
  );
}
