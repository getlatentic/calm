import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import type { PackDraw } from "../../lib/conditionRuns";

type PackDrawPickerProps = {
  chosenAttempt: number;
  draws: PackDraw[];
  onChoose: (attempt: string) => void;
};

/** Switches between a study's draws of one condition. */
export function PackDrawPicker({ draws, chosenAttempt, onChoose }: PackDrawPickerProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Draw</span>
      <ToggleGroup
        aria-label="Draw"
        size="sm"
        spacing={1}
        value={[String(chosenAttempt)]}
        onValueChange={(next) => {
          if (next[0]) {
            onChoose(next[0]);
          }
        }}
      >
        {draws.map((each) => (
          <ToggleGroupItem key={each.attempt} value={String(each.attempt)}>
            {each.attempt}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
