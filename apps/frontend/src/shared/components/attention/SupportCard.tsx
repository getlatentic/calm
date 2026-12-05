import type { SupportOption } from "@calm/attention";

import { cn } from "@/shared/lib/utils";

import { supportOptionKey } from "./attentionCopy";
import { SuggestedMark, SupportDetail, SupportTitle } from "./AttentionParts";
import { DockCard } from "./DockCard";

function SupportOptionButton({
  option,
  onChoose,
}: {
  onChoose: (option: SupportOption) => void;
  option: SupportOption;
}) {
  const tone = option.recommended ? "border-accent bg-accent-soft hover:bg-accent-soft" : "border-line";
  return (
    <button
      className={cn(
        "hover:bg-sunken flex w-full flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-accent/50",
        tone,
      )}
      type="button"
      onClick={() => onChoose(option)}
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
export function SupportCard({
  options,
  onChoose,
}: {
  onChoose: (option: SupportOption) => void;
  options: readonly SupportOption[];
}) {
  return (
    <DockCard
      description="Pick what feels useful. You can always carry on."
      testId="support-options"
      title="What would you like to do next?"
    >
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
