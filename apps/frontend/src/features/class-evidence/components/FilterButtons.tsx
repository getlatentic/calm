import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import { type EvidenceFilter, filterChoices } from "../lib/evidence";
import { ButtonGroup } from "./EvidenceParts";

const TONE = {
  chosen: "border-foreground text-foreground",
  other: "border-input bg-transparent text-muted-foreground",
};

function FilterButton({
  choice,
  onSelect,
}: {
  choice: ReturnType<typeof filterChoices>[number];
  onSelect: (filter: EvidenceFilter) => void;
}) {
  const tone = TONE[choice.isSelected ? "chosen" : "other"];
  return (
    <Button
      aria-pressed={choice.isSelected}
      className={cn("h-auto gap-1 rounded-none px-3 py-1.5 font-normal", tone)}
      size="sm"
      variant="outline"
      onClick={() => onSelect(choice.key)}
    >
      {choice.label} <span className="text-muted-foreground/70">{choice.count}</span>
    </Button>
  );
}

export function FilterButtons({
  selected,
  counts,
  onSelect,
}: {
  counts: Record<EvidenceFilter, number>;
  onSelect: (filter: EvidenceFilter) => void;
  selected: EvidenceFilter;
}) {
  return (
    <ButtonGroup label="Show">
      {filterChoices(selected, counts).map((choice) => (
        <FilterButton key={choice.key} choice={choice} onSelect={onSelect} />
      ))}
    </ButtonGroup>
  );
}
