import type { ReactNode } from "react";

import { PlayCircleIcon } from "lucide-react";

const ICON_TONE = {
  success: "bg-success-tint text-success-ink",
  accent: "bg-accent-soft text-accent-deep",
} as const;

const PANEL_ICON_TONE = {
  active: "bg-success-tint text-success-ink",
  idle: "bg-accent-soft text-accent-deep",
} as const;

export function DialogIcon({ tone, children }: { children: ReactNode; tone: keyof typeof ICON_TONE }) {
  return (
    <span aria-hidden className={`grid size-10 place-items-center rounded-full ${ICON_TONE[tone]}`}>
      {children}
    </span>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-3 gap-2">{children}</div>;
}

export function Stat({ value, label }: { label: string; value: number }) {
  return (
    <div className="bg-sunken rounded-lg px-3 py-2">
      <p className="text-ink text-xl leading-none font-semibold">{value}</p>
      <p className="text-ink-2 mt-1 text-xs">{label}</p>
    </div>
  );
}

export function SummaryLine({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 text-sm">{children}</p>;
}

export function SuggestionList({ heading, children }: { children: ReactNode; heading: ReactNode }) {
  return (
    <section aria-label="Suggestions for next time" className="grid gap-2">
      <h3 className="text-ink flex items-center gap-1.5 text-sm font-medium">{heading}</h3>
      {children}
    </section>
  );
}

export function SuggestionCard({
  id,
  title,
  detail,
  children,
}: {
  children: ReactNode;
  detail: string;
  id: string;
  title: string;
}) {
  return (
    <div className="border-line bg-accent-soft/40 grid gap-2 rounded-lg border p-3" data-testid={`suggestion-${id}`}>
      <div>
        <p className="text-ink text-sm font-medium">{title}</p>
        <p className="text-ink-2 text-sm">{detail}</p>
      </div>
      <div className="flex justify-end gap-2">{children}</div>
    </div>
  );
}

export function PromiseList({ children }: { children: ReactNode }) {
  return <ul className="grid gap-2.5 pt-3">{children}</ul>;
}

export function PromiseItem({ children }: { children: ReactNode }) {
  return <li className="text-ink-2 flex items-start gap-2.5 text-sm">{children}</li>;
}

export function ConsentField({ children }: { children: ReactNode }) {
  return <div className="grid gap-1.5">{children}</div>;
}

export function ConsentHint({ children }: { children: ReactNode }) {
  return (
    <p className="text-warning-ink px-1 text-[13px] font-semibold" id="adult-hint" role="alert">
      {children}
    </p>
  );
}

function RecordedGazeButton({ onChoose, children }: { children: ReactNode; onChoose: () => void }) {
  return (
    <button
      className="border-line-2 hover:bg-sunken flex items-start gap-2.5 rounded-lg border border-dashed p-3 text-left text-sm"
      data-testid="recorded-gaze"
      type="button"
      onClick={onChoose}
    >
      {children}
    </button>
  );
}

export function RecordedGazeChoice({
  title,
  detail,
  onChoose,
}: {
  detail: string;
  onChoose: () => void;
  title: string;
}) {
  return (
    <RecordedGazeButton onChoose={onChoose}>
      <PlayCircleIcon aria-hidden className="text-accent-deep mt-0.5 size-4 shrink-0" />
      <span>
        <span className="text-ink font-medium">{title}</span>
        <span className="text-ink-2 block">{detail}</span>
      </span>
    </RecordedGazeButton>
  );
}

export function DockHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-start gap-3">{children}</header>;
}

export function DockIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="bg-accent-soft text-accent-deep mt-0.5 grid size-8 shrink-0 place-items-center rounded-full"
    >
      {children}
    </span>
  );
}

export function DockHeading({ children }: { children: ReactNode }) {
  return <div className="min-w-0">{children}</div>;
}

export function DockActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2">{children}</div>;
}

export function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Learning support"
      className="bg-sunken flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
      data-testid="attention-panel"
    >
      {children}
    </section>
  );
}

export function PanelSummary({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 items-center gap-3">{children}</div>;
}

export function PanelIcon({ active, children }: { active: boolean; children: ReactNode }) {
  const tone = active ? PANEL_ICON_TONE.active : PANEL_ICON_TONE.idle;
  return (
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${tone}`}>
      {children}
    </span>
  );
}

export function PanelText({ children }: { children: ReactNode }) {
  return <div className="min-w-0 leading-tight">{children}</div>;
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return <p className="text-ink text-sm font-medium">{children}</p>;
}

export function PanelStatus({ children }: { children: ReactNode }) {
  return (
    <p className="text-ink-2 truncate text-xs" role="status">
      {children}
    </p>
  );
}

export function PanelActions({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 gap-1.5">{children}</div>;
}

export function ChoiceOption({ label, detail }: { detail: string | undefined; label: string }) {
  const hasDetail = detail !== undefined;
  return (
    <span className="flex flex-col">
      <span className="text-ink font-medium">{label}</span>
      {hasDetail && <span className="text-ink-2 text-xs font-normal">{detail}</span>}
    </span>
  );
}

export function AnswerActions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-2">{children}</div>;
}

export function SuggestedMark() {
  return <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-white">Suggested</span>;
}

export function SupportTitle({ children }: { children: ReactNode }) {
  return (
    <span className="text-ink flex w-full items-center justify-between gap-2 text-sm font-medium">{children}</span>
  );
}

export function SupportDetail({ children }: { children: ReactNode }) {
  return <span className="text-ink-2 text-xs">{children}</span>;
}
