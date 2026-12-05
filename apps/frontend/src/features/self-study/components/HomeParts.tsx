import type { ReactNode } from "react";

export function HomeMain({ children }: { children: ReactNode }) {
  return <main className="mx-auto grid w-full max-w-[42rem] content-start gap-5 px-4 py-10 sm:py-16">{children}</main>;
}

export function HomeHeader({ children }: { children: ReactNode }) {
  return <header className="grid gap-1.5">{children}</header>;
}

export function HomeTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-[1.75rem] font-semibold text-ink">{children}</h1>;
}

export function HomeIntro({ children }: { children: ReactNode }) {
  return <p className="text-[15px] text-ink-2">{children}</p>;
}

export function TourReopenButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="justify-self-start text-sm font-medium text-accent-deep hover:underline" data-testid="tour-reopen">
      Take the guided tour
    </button>
  );
}

export function TopicsSection({ children }: { children: ReactNode }) {
  return (
    <section className="grid gap-2.5" aria-label="Topics from your class">
      <h2 className="text-xs font-semibold text-ink-2">Or pick a topic from your class</h2>
      {children}
    </section>
  );
}
