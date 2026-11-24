import type { SupportOption } from "@calm/attention";

import { cn } from "@/shared/lib/utils";

import { DockCard } from "./DockCard";

/**
 * What the learner can do next, after saying their attention drifted. Every option is something in
 * the note itself, one is marked as the likely help, and carrying on is always there.
 */
export function SupportCard({ options, onChoose }: { options: readonly SupportOption[]; onChoose: (option: SupportOption) => void }) {
  return (
    <DockCard testId="support-options" title="What would you like to do next?" description="Pick what feels useful. You can always carry on.">
      <ul className="grid gap-1.5">
        {options.map((option) => (
          <li key={`${option.support}-${option.actionId ?? "none"}`}>
            <button
              type="button"
              onClick={() => onChoose(option)}
              className={cn(
                "flex w-full flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors outline-none hover:bg-sunken focus-visible:ring-3 focus-visible:ring-accent/50",
                option.recommended ? "border-accent bg-accent-soft hover:bg-accent-soft" : "border-line",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2 text-sm font-medium text-ink">
                {option.title}
                {option.recommended ? <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-white">Suggested</span> : null}
              </span>
              <span className="text-xs text-ink-2">{option.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </DockCard>
  );
}
