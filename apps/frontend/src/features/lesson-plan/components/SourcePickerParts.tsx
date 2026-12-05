import type { ReactNode, Ref } from "react";

import { Button } from "@/shared/components/ui/button";

/** The ways to choose a plan, side by side on a wide screen. */
export function ModeGroup({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div aria-label={label} className="grid gap-2 sm:grid-cols-2" role="group">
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
  hint: string;
  label: string;
  onClick: () => void;
}) {
  const className = `${MODE_BUTTON_CLASS} ${MODE_TONE_CLASS[active ? "active" : "idle"]}`;
  return (
    <Button
      aria-pressed={active}
      className={className}
      variant="ghost"
      onClick={onClick}
    >
      <span className="text-sm font-semibold text-foreground">{label}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </Button>
  );
}

/** The controls for one way of choosing a plan, named for a screen reader. */
export function SourceFieldset({ legend, children }: { children: ReactNode; legend: string; }) {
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
  accept: string;
  inputRef: Ref<HTMLInputElement>;
  label: string;
  onPick: (file: File | undefined) => void;
}) {
  return (
    <input
      ref={inputRef}
      accept={accept}
      aria-label={label}
      className="sr-only"
      type="file"
      onChange={(event) => onPick(event.target.files?.[0])}
    />
  );
}

export function PickerLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}
