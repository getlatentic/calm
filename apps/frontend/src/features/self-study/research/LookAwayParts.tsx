import type { ReactNode, RefObject } from "react";

import { PASSAGE } from "./passage";

export function TestLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[45rem] content-start gap-5 px-4 py-6 sm:px-6 lg:py-8">{children}</div>
  );
}

export function IntroCard({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="look-away-title"
      className="border-line bg-surface grid justify-items-start gap-3 rounded-2xl border p-5"
      data-testid="look-away-intro"
    >
      <h1 className="text-ink text-xl font-semibold" id="look-away-title">
        Look-away test
      </h1>
      {children}
    </section>
  );
}

/** The instruction running now, large, with its seconds left. */
export function CueBanner({ instruction, secondsLeft }: { instruction: string; secondsLeft: number }) {
  return (
    <div
      aria-live="assertive"
      className="bg-ink sticky top-0 z-20 flex items-center justify-between gap-4 rounded-2xl px-5 py-4 text-white shadow-lg"
      data-testid="look-away-cue"
      role="status"
    >
      <p className="text-xl font-semibold">{instruction}</p>
      <p className="text-3xl font-semibold tabular-nums">{secondsLeft}</p>
    </div>
  );
}

/** The text read during the test; gaze is judged against this element. */
export function Passage({ passageRef }: { passageRef: RefObject<HTMLElement | null> }) {
  return (
    <article
      ref={passageRef}
      className="border-line bg-surface text-ink grid gap-3 rounded-2xl border p-6 text-[15px] leading-relaxed"
      data-testid="look-away-passage"
    >
      <h2 className="text-lg font-semibold">{PASSAGE.title}</h2>
      {PASSAGE.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </article>
  );
}
