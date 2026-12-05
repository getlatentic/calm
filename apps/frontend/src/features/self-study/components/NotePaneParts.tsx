import type { ReactNode, Ref } from "react";

export function NoteScroll({ scrollRef, children }: { children: ReactNode; scrollRef: Ref<HTMLDivElement> }) {
  return (
    <div
      ref={scrollRef}
      className="bg-bg relative min-w-0 flex-1 lg:min-h-0 lg:overflow-y-auto"
      data-testid="note-pane"
    >
      {children}
    </div>
  );
}

export function NoteColumn({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[45rem] content-start gap-5 px-4 py-6 sm:px-6 lg:py-8">{children}</div>
  );
}

export function NoteTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-ink text-2xl font-semibold" data-enter="start">
      {children}
    </h1>
  );
}

export function StickyPanel({ children }: { children: ReactNode }) {
  return <div className="bg-bg sticky top-0 z-10 -mx-2 px-2 py-2">{children}</div>;
}
