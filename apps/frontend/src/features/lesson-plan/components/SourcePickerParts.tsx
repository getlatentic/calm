import type { ReactNode, Ref } from "react";

import { Button } from "@/shared/components/ui/button";

/** The ways to choose a plan, side by side on a wide screen. */
export function ModeGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="grid gap-2 sm:grid-cols-2">
      {children}
    </div>
  );
}

const MODE_BUTTON_CLASS =
  "h-auto flex-col items-start justify-start gap-0.5 rounded-none whitespace-normal border px-3 py-2 text-left font-normal hover:bg-transparent";

const MODE_TONE_CLASS = {
  active: "border-foreground bg-card",
  idle: "border-input text-muted-foreground hover:border-muted-foreground",
} as const;

export function ModeButton({
  active,
  label,
  hint,
  onClick,
}: {
  active: boolean;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  const className = `${MODE_BUTTON_CLASS} ${MODE_TONE_CLASS[active ? "active" : "idle"]}`;
  return (
    <Button
      variant="ghost"
      aria-pressed={active}
      onClick={onClick}
      className={className}
    >
      <span className="text-sm font-semibold text-foreground">{label}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </Button>
  );
}

/** The controls for one way of choosing a plan, named for a screen reader. */
export function SourceFieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{legend}</legend>
      {children}
    </fieldset>
  );
}

/** The real file input, hidden; a button opens it. */
export function HiddenFileInput({
  inputRef,
  label,
  accept,
  onPick,
}: {
  inputRef: Ref<HTMLInputElement>;
  label: string;
  accept: string;
  onPick: (file: File | undefined) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      aria-label={label}
      className="sr-only"
      onChange={(event) => onPick(event.target.files?.[0])}
    />
  );
}

export function PickerLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}
