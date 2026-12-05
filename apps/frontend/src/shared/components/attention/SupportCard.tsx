import type { SupportOption } from "@calm/attention";

import { cn } from "@/shared/lib/utils";

import { supportOptionKey } from "./attentionCopy";
import { SuggestedMark, SupportDetail, SupportTitle } from "./AttentionParts";
import { DockCard } from "./DockCard";

function SupportOptionButton({ option, onChoose }: { option: SupportOption; onChoose: (option: SupportOption) => void }) {
  const tone = option.recommended ? "border-accent bg-accent-soft hover:bg-accent-soft" : "border-line";
  return (
    <button
      type="button"
      onClick={() => onChoose(option)}
      className={cn(
        "flex w-full flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors outline-none hover:bg-sunken focus-visible:ring-3 focus-visible:ring-accent/50",
        tone,
      )}
    >
      <SupportTitle>
        {option.title}
        {option.recommended && <SuggestedMark />}
      </SupportTitle>
      <SupportDetail>{option.detail}</SupportDetail>
    </button>
  );
}

/**
 * What the learner can do next, after saying their attention drifted. Every option is something in
 * the note itself, one is marked as the likely help, and carrying on is always there.
 */
export function SupportCard({ options, onChoose }: { options: readonly SupportOption[]; onChoose: (option: SupportOption) => void }) {
  return (
    <DockCard testId="support-options" title="What would you like to do next?" description="Pick what feels useful. You can always carry on.">
      <ul className="grid gap-1.5">
        {options.map((option) => (
          <li key={supportOptionKey(option)}>
            <SupportOptionButton option={option} onChoose={onChoose} />
          </li>
        ))}
      </ul>
    </DockCard>
  );
}
