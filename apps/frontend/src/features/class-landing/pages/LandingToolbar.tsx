import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { termOptions, termWithId } from "../lib/weeks";

type TermPicker = {
  onSwitch: (term: TeachingWorkspace) => void;
  openTermId: string;
  terms: TeachingWorkspace[];
};

type WeekJump = { exists: boolean; onGo: () => void };

type LandingToolbarProps = {
  nothingPlanned: boolean;
  termPicker: TermPicker;
  weekJump: WeekJump;
};

/** Choosing another term of the class, jumping to this week, and a hint for a class with no plans. */
export function LandingToolbar({ termPicker, weekJump, nothingPlanned }: LandingToolbarProps) {
  const { terms, onSwitch } = termPicker;
  const hasManyTerms = terms.length > 1;
  const options = termOptions(terms);
  const pickTerm = (id: string) => {
    const next = termWithId(terms, id);
    if (next) {
      onSwitch(next);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      {hasManyTerms && (
        <OptionSelect
          aria-label="Term"
          className="w-auto bg-muted text-xs font-semibold text-foreground"
          options={options}
          value={termPicker.openTermId}
          onValueChange={pickTerm}
        />
      )}
      {weekJump.exists && (
        <Button size="sm" variant="secondary" onClick={weekJump.onGo}>
          Go to this week
        </Button>
      )}
      {nothingPlanned && (
        <p className="text-sm text-muted-foreground">Open a week, then open a lesson to start planning.</p>
      )}
    </div>
  );
}
