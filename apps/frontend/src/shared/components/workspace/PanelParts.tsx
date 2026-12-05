import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

export function PanelLayout({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-0 flex-col">{children}</div>;
}

export function TabBar({ children }: { children: ReactNode }) {
  return (
    <div aria-label="Panel" className="flex gap-6 border-b border-border px-6" role="tablist">
      {children}
    </div>
  );
}

const TAB_CLASS = {
  selected:
    "-mb-px h-auto rounded-none border-0 border-b-2 px-0 py-3.5 text-sm hover:bg-transparent border-foreground font-semibold text-foreground",
  unselected:
    "-mb-px h-auto rounded-none border-0 border-b-2 px-0 py-3.5 text-sm hover:bg-transparent border-transparent font-normal text-muted-foreground hover:text-foreground",
} as const;

export function PanelTab({
  id,
  controls,
  selected,
  onSelect,
  children,
}: {
  children: ReactNode;
  controls: string;
  id: string;
  onSelect: () => void;
  selected: boolean;
}) {
  const className = selected ? TAB_CLASS.selected : TAB_CLASS.unselected;
  const tab = {
    variant: "ghost",
    id,
    role: "tab",
    "aria-selected": selected,
    "aria-controls": controls,
    onClick: onSelect,
    className,
  } satisfies ComponentProps<typeof Button>;
  return <Button {...tab}>{children}</Button>;
}

export function TabPanel({
  id,
  labelledBy,
  hidden,
  children,
}: {
  children: ReactNode;
  hidden: boolean;
  id: string;
  labelledBy: string;
}) {
  const hiddenMark = hidden ? "" : undefined;
  return (
    <div
      aria-labelledby={labelledBy}
      className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 data-[hidden]:hidden"
      data-hidden={hiddenMark}
      hidden={hidden}
      id={id}
      role="tabpanel"
    >
      {children}
    </div>
  );
}

export function EmptyNeeds({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground/70">{children}</p>;
}

export function NeedsLayout({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-3 border border-border bg-card p-4">{children}</section>;
}

export function NeedsHeading({ title, detail }: { detail?: string; title: string }) {
  const hasDetail = Boolean(detail);
  return (
    <div className="flex flex-col gap-0.5">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {hasDetail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

export function NeedsActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}
