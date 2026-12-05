import type { ReactNode } from "react";

import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-accent-deep text-xs font-medium">{children}</p>;
}

export function SourceOptions({ children }: { children: ReactNode }) {
  return (
    <div aria-label="How to track your gaze" className="grid gap-2.5" role="radiogroup">
      {children}
    </div>
  );
}

type SourceChoice = {
  body: string;
  isDefault: boolean;
  selected: boolean;
  source: string;
  title: string;
};

type SourceOptionProps = {
  onSelect: () => void;
  option: SourceChoice;
};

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
      <span aria-hidden className={cn("bg-surface mt-0.5 size-4 shrink-0 rounded-full border", radioTone)} />
      <span className="grid gap-0.5">
        <span className="text-ink flex items-center gap-2 font-semibold">
          {title}
          {isDefault && (
            <span className="bg-accent-deep rounded-full px-2 py-px text-[11px] font-medium text-white">Default</span>
          )}
        </span>
        <span className="text-ink-2 text-[13px]">{body}</span>
      </span>
    </button>
  );
}

type AdultConsentProps = {
  adult: boolean;
  missing: boolean;
  onChange: (adult: boolean) => void;
};

export function AdultConsent({ adult, missing, onChange }: AdultConsentProps) {
  const tone = missing ? CONSENT_TONE.missing : CONSENT_TONE.given;
  const hintId = missing ? "focus-adult-hint" : undefined;
  return (
    <div className="grid gap-1.5">
      <Label
        className={cn(
          "text-ink-2 has-data-checked:bg-accent-soft items-start gap-2 rounded-lg border p-3 text-sm font-normal has-data-checked:border-accent",
          tone,
        )}
      >
        <Checkbox
          aria-describedby={hintId}
          checked={adult}
          data-testid="focus-adult"
          onCheckedChange={(value) => onChange(value)}
        />
        <span>I am 18 or older and I agree to use my camera for this.</span>
      </Label>
      {missing && (
        <p className="text-warning-ink px-1 text-[13px] font-semibold" id="focus-adult-hint" role="alert">
          ↑ Tick this first
        </p>
      )}
    </div>
  );
}
