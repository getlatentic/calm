import type { CSSProperties, ReactNode } from "react";

export function Spotlight({ box }: { box: CSSProperties }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed z-50 rounded-2xl shadow-[0_0_0_9999px_rgba(18,30,41,0.5)] outline-2 outline-white transition-all duration-300 motion-reduce:transition-none"
      style={box}
    />
  );
}

export function TipCard({
  title,
  position,
  children,
}: {
  children: ReactNode;
  position: CSSProperties;
  title: string;
}) {
  return (
    <div
      aria-label={title}
      className="bg-surface fixed z-50 grid w-80 max-w-[calc(100vw-24px)] animate-in gap-2.5 rounded-2xl p-4 shadow-2xl duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
      data-testid="tour-tip"
      role="dialog"
      style={position}
    >
      {children}
    </div>
  );
}

export function TipTitle({ children }: { children: ReactNode }) {
  return <p className="text-ink font-semibold">{children}</p>;
}

export function TipBody({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 text-sm">{children}</p>;
}

export function TipFooter({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between">{children}</div>;
}

export function TipCount({ children }: { children: ReactNode }) {
  return <span className="text-faint text-xs">{children}</span>;
}
