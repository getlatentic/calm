import type { CSSProperties, ReactNode, RefObject } from "react";

import { CANVAS } from "./slideStage";

/** The space a slide is shown in: 16:9 across the full width, shorter only where the pane runs out of height. */
export function SlideStage({ stage, children }: { children: ReactNode; stage: RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={stage}
      className="relative flex aspect-video min-h-0 w-full items-center justify-center"
    >
      {children}
    </div>
  );
}

/** The 16:9 canvas, drawn at its own size and scaled as a whole to fit the stage. */
export function SlideFrame({ scale, children }: { children: ReactNode; scale: number }) {
  const box: CSSProperties = { width: CANVAS.width * scale, height: CANVAS.height * scale };
  const canvas: CSSProperties = { width: CANVAS.width, height: CANVAS.height, transform: `scale(${scale})` };
  const shown = scale > 0 ? "" : "invisible";
  return (
    <div className={`relative overflow-hidden rounded-xl shadow-md ring-1 ring-border ${shown}`} style={box}>
      <div className="absolute top-0 left-0 origin-top-left" style={canvas}>
        {children}
      </div>
    </div>
  );
}

const fitted = (fit: number) => ({ "--fit": fit }) as CSSProperties;

export function CoverCanvas({ children, fit }: { children: ReactNode; fit: number }) {
  return (
    <article className="flex h-full flex-col justify-center gap-10 bg-primary px-24 py-20 text-white" style={fitted(fit)}>
      {children}
    </article>
  );
}

export function CoverTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[calc(var(--fit)*76px)] leading-[1.1] font-semibold [&_p]:m-0 [&_p]:inline">{children}</h2>
  );
}

export function CoverPoint({ children }: { children: ReactNode }) {
  return <p className="text-[calc(var(--fit)*34px)] text-white/85">{children}</p>;
}

export function CoverObjectives({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-3 border-t-2 border-white/30 pt-8 text-[calc(var(--fit)*30px)] leading-snug text-white">
      {items.map((item, at) => (
        <li key={at}>{item}</li>
      ))}
    </ul>
  );
}

export function ContentCanvas({ children, fit }: { children: ReactNode; fit: number }) {
  return (
    <article
      className="flex h-full flex-col gap-8 border-l-[20px] border-l-primary bg-white px-20 py-16 text-foreground"
      style={fitted(fit)}
    >
      {children}
    </article>
  );
}

export function SlideTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="shrink-0 text-[calc(var(--fit)*52px)] leading-tight font-semibold [&_p]:m-0 [&_p]:inline">
      {children}
    </h2>
  );
}

/** What is under the title; the text shrinks until this fits the canvas. */
export function SlideBody({ body, children }: { body: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return (
    <div ref={body} className="flex min-h-0 flex-1 flex-col gap-8 overflow-hidden">
      {children}
    </div>
  );
}

export function SideBySide({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 grid-cols-2 items-center gap-12">{children}</div>;
}

export function PointList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-[calc(var(--fit)*22px)]">{children}</ul>;
}

export function PointItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-5 text-[calc(var(--fit)*38px)] leading-snug">
      <span aria-hidden className="text-primary">
        •
      </span>
      <div className="min-w-0 [&_p]:m-0">{children}</div>
    </li>
  );
}

/** A drawing given all the room the layout leaves it, never wider or taller than that room. */
export function FigureArea({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-0 flex-1 items-center justify-center">{children}</div>;
}

export function DeckColumn({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-3">{children}</div>;
}

export function SpeakerNotes({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Speaker notes"
      className="max-h-36 shrink-0 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-4"
    >
      <p className="text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">Speaker notes</p>
      <div className="prose prose-sm mt-1 max-w-none text-muted-foreground">{children}</div>
    </section>
  );
}
