import { PlayCircleIcon } from "lucide-react";
import type { ReactNode } from "react";

const ICON_TONE = {
  success: "bg-success-tint text-success-ink",
  accent: "bg-accent-soft text-accent-deep",
} as const;

const PANEL_ICON_TONE = {
  active: "bg-success-tint text-success-ink",
  idle: "bg-accent-soft text-accent-deep",
} as const;

export function DialogIcon({ tone, children }: { tone: keyof typeof ICON_TONE; children: ReactNode }) {
  return (
    <span className={`grid size-10 place-items-center rounded-full ${ICON_TONE[tone]}`} aria-hidden>
      {children}
    </span>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-3 gap-2">{children}</div>;
}

export function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg bg-sunken px-3 py-2">
      <p className="text-xl leading-none font-semibold text-ink">{value}</p>
      <p className="mt-1 text-xs text-ink-2">{label}</p>
    </div>
  );
}

export function SummaryLine({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-2">{children}</p>;
}

export function SuggestionList({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  return (
    <section aria-label="Suggestions for next time" className="grid gap-2">
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink">{heading}</h3>
      {children}
    </section>
  );
}

export function SuggestionCard({ id, title, detail, children }: { id: string; title: string; detail: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 rounded-lg border border-line bg-accent-soft/40 p-3" data-testid={`suggestion-${id}`}>
      <div>
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="text-sm text-ink-2">{detail}</p>
      </div>
      <div className="flex justify-end gap-2">{children}</div>
    </div>
  );
}

export function PromiseList({ children }: { children: ReactNode }) {
  return <ul className="grid gap-2.5 pt-3">{children}</ul>;
}

export function PromiseItem({ children }: { children: ReactNode }) {
  return <li className="flex items-start gap-2.5 text-sm text-ink-2">{children}</li>;
}

export function ConsentField({ children }: { children: ReactNode }) {
  return <div className="grid gap-1.5">{children}</div>;
}

export function ConsentHint({ children }: { children: ReactNode }) {
  return (
    <p id="adult-hint" role="alert" className="px-1 text-[13px] font-semibold text-warning-ink">
      {children}
    </p>
  );
}

function RecordedGazeButton({ onChoose, children }: { onChoose: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onChoose}
      className="flex items-start gap-2.5 rounded-lg border border-dashed border-line-2 p-3 text-left text-sm hover:bg-sunken"
      data-testid="recorded-gaze"
    >
      {children}
    </button>
  );
}

export function RecordedGazeChoice({ title, detail, onChoose }: { title: string; detail: string; onChoose: () => void }) {
  return (
    <RecordedGazeButton onChoose={onChoose}>
      <PlayCircleIcon className="mt-0.5 size-4 shrink-0 text-accent-deep" aria-hidden />
      <span>
        <span className="font-medium text-ink">{title}</span>
        <span className="block text-ink-2">{detail}</span>
      </span>
    </RecordedGazeButton>
  );
}

export function DockHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-start gap-3">{children}</header>;
}

export function DockIcon({ children }: { children: ReactNode }) {
  return (
    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-deep" aria-hidden>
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
    <section aria-label="Learning support" data-testid="attention-panel" className="flex items-center justify-between gap-3 rounded-xl bg-sunken px-3.5 py-2.5">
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
    <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone}`} aria-hidden>
      {children}
    </span>
  );
}

export function PanelText({ children }: { children: ReactNode }) {
  return <div className="min-w-0 leading-tight">{children}</div>;
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return <p className="text-sm font-medium text-ink">{children}</p>;
}

export function PanelStatus({ children }: { children: ReactNode }) {
  return (
    <p className="truncate text-xs text-ink-2" role="status">
      {children}
    </p>
  );
}

export function PanelActions({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 gap-1.5">{children}</div>;
}

export function ChoiceOption({ label, detail }: { label: string; detail: string | undefined }) {
  const hasDetail = detail !== undefined;
  return (
    <span className="flex flex-col">
      <span className="font-medium text-ink">{label}</span>
      {hasDetail && <span className="text-xs font-normal text-ink-2">{detail}</span>}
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
  return <span className="flex w-full items-center justify-between gap-2 text-sm font-medium text-ink">{children}</span>;
}

export function SupportDetail({ children }: { children: ReactNode }) {
  return <span className="text-xs text-ink-2">{children}</span>;
}
