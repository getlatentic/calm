import type { ReactNode } from "react";

export function HomeMain({ children }: { children: ReactNode }) {
  return <main className="mx-auto grid w-full max-w-[42rem] content-start gap-5 px-4 py-10 sm:py-16">{children}</main>;
}

export function HomeHeader({ children }: { children: ReactNode }) {
  return <header className="grid gap-1.5">{children}</header>;
}

export function HomeTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-ink text-[1.75rem] font-semibold">{children}</h1>;
}

export function HomeIntro({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 text-[15px]">{children}</p>;
}

export function TourReopenButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="text-accent-deep justify-self-start text-sm font-medium hover:underline"
      data-testid="tour-reopen"
      type="button"
      onClick={onClick}
    >
      Take the guided tour
    </button>
  );
}

export function TopicsSection({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Topics from your class" className="grid gap-2.5">
      <h2 className="text-ink-2 text-xs font-semibold">Or pick a topic from your class</h2>
      {children}
    </section>
  );
}
