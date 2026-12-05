import type { ReactNode } from "react";

import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-medium text-accent-deep">{children}</p>;
}

export function SourceOptions({ children }: { children: ReactNode }) {
  return (
    <div aria-label="How to track your gaze" className="grid gap-2.5" role="radiogroup">
      {children}
    </div>
  );
}

export type SourceChoice = {
  body: string;
  isDefault: boolean;
  selected: boolean;
  source: string;
  title: string;
};

type SourceOptionProps = {
  onSelect: () => void;
  option: SourceChoice;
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
      aria-checked={selected}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-accent/50",
        optionTone,
      )}
      data-testid={`focus-${source}`}
      role="radio"
      type="button"
      onClick={onSelect}
    >
      <span aria-hidden className={cn("mt-0.5 size-4 shrink-0 rounded-full border bg-surface", radioTone)} />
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
        <Checkbox aria-describedby={hintId} checked={adult} data-testid="focus-adult" onCheckedChange={confirm} />
        <span>I am 18 or older and I agree to use my camera for this.</span>
      </Label>
      {missing && (
        <p className="px-1 text-[13px] font-semibold text-warning-ink" id="focus-adult-hint" role="alert">
          ↑ Tick this first
        </p>
      )}
    </div>
  );
}
