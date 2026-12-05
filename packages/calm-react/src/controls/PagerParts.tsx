import type { ReactNode } from "react";

export function PagerLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-3">{children}</div>;
}

export function PagerBar({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center justify-between gap-3">{children}</div>;
}

export function PagerLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold text-muted-foreground">{children}</p>;
}

export function PagerButtons({ children }: { children: ReactNode }) {
  return <div className="flex gap-2">{children}</div>;
}

export function PagerBody({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col">{children}</div>;
}
