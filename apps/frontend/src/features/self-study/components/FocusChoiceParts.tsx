import type { ReactNode } from "react";

import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-medium text-accent-deep">{children}</p>;
}

export function SourceOptions({ children }: { children: ReactNode }) {
  return (
    <div role="radiogroup" aria-label="How to track your gaze" className="grid gap-2.5">
      {children}
    </div>
  );
}

export type SourceChoice = {
  source: string;
  title: string;
  body: string;
  selected: boolean;
  isDefault: boolean;
};

type SourceOptionProps = {
  option: SourceChoice;
  onSelect: () => void;
}

const OPTION_TONE = {
  selected: "border-accent bg-accent-soft",
  idle: "border-line hover:bg-sunken",
};

const RADIO_TONE = {
  selected: "border-[5px] border-accent-deep",
  idle: "border-line-2",
};

const CONSENT_TONE = {
  missing: "border-warning bg-warning-tint",
  given: "border-line",
};

export function SourceOption({ option, onSelect }: SourceOptionProps) {
  const { source, title, body, selected, isDefault } = option;
  const optionTone = selected ? OPTION_TONE.selected : OPTION_TONE.idle;
  const radioTone = selected ? RADIO_TONE.selected : RADIO_TONE.idle;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      data-testid={`focus-${source}`}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-accent/50",
        optionTone,
      )}
    >
      <span className={cn("mt-0.5 size-4 shrink-0 rounded-full border bg-surface", radioTone)} aria-hidden />
      <span className="grid gap-0.5">
        <span className="flex items-center gap-2 font-semibold text-ink">
          {title}
          {isDefault && <span className="rounded-full bg-accent-deep px-2 py-px text-[11px] font-medium text-white">Default</span>}
        </span>
        <span className="text-[13px] text-ink-2">{body}</span>
      </span>
    </button>
  );
}

type AdultConsentProps = {
  adult: boolean;
  missing: boolean;
  onChange: (adult: boolean) => void;
}

export function AdultConsent({ adult, missing, onChange }: AdultConsentProps) {
  const tone = missing ? CONSENT_TONE.missing : CONSENT_TONE.given;
  const confirm = (value: boolean) => onChange(value === true);
  const hintId = missing ? "focus-adult-hint" : undefined;
  return (
    <div className="grid gap-1.5">
      <Label
        className={cn(
          "items-start gap-2 rounded-lg border p-3 text-sm font-normal text-ink-2 has-data-checked:border-accent has-data-checked:bg-accent-soft",
          tone,
        )}
      >
        <Checkbox checked={adult} onCheckedChange={confirm} aria-describedby={hintId} data-testid="focus-adult" />
        <span>I am 18 or older and I agree to use my camera for this.</span>
      </Label>
      {missing && (
        <p id="focus-adult-hint" role="alert" className="px-1 text-[13px] font-semibold text-warning-ink">
          ↑ Tick this first
        </p>
      )}
    </div>
  );
}
