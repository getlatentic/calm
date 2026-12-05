import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

const GAP = { 2: "space-y-2", 3: "space-y-3", 4: "space-y-4", 5: "space-y-5" } as const;

export function Stack({ gap, children }: { children: ReactNode; gap: keyof typeof GAP; }) {
  return <div className={GAP[gap]}>{children}</div>;
}

export function StackSection({ gap, children }: { children: ReactNode; gap: keyof typeof GAP; }) {
  return <section className={GAP[gap]}>{children}</section>;
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

const LEGEND_CLASS = {
  bold: "text-sm font-semibold text-muted-foreground",
  plain: "text-sm text-muted-foreground",
};

export function QuestionBox({
  legend,
  bold,
  children,
}: {
  bold?: boolean;
  children: ReactNode;
  legend: ReactNode;
}) {
  const legendClass = bold ? LEGEND_CLASS.bold : LEGEND_CLASS.plain;
  return (
    <fieldset className="space-y-2 border border-input bg-card p-3">
      <legend className={legendClass}>
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

export function EntryHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-center justify-between">{children}</header>;
}

export function RecordingFor({ studentName }: { studentName: string }) {
  return <p className="text-sm font-semibold text-foreground">Recording for {studentName}</p>;
}

export function ModeTabs({ children }: { children: ReactNode }) {
  return <div className="flex gap-0.5 border border-input text-xs">{children}</div>;
}

const TAB_TONE = {
  active: "bg-accent text-primary hover:bg-accent hover:text-primary",
  inactive: "text-muted-foreground",
};

export function ModeTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  const tone = active ? TAB_TONE.active : TAB_TONE.inactive;
  return (
    <Button className={cn("h-auto rounded-none px-3 py-1 font-semibold", tone)} size="sm" variant="ghost" onClick={onClick}>
      {children}
    </Button>
  );
}

export function ScoreList({ children }: { children: ReactNode }) {
  return <ul className="space-y-2">{children}</ul>;
}

export function ScoreRow({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <li className="flex items-center justify-between gap-3 border border-input bg-card px-3 py-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1 text-sm text-muted-foreground">{children}</span>
    </li>
  );
}

export function QuestionActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}

export function MistakeFields({ children }: { children: ReactNode }) {
  return <div className="grid gap-2 sm:grid-cols-2">{children}</div>;
}
