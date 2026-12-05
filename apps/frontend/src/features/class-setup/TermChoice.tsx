import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { TermLegend } from "./ClassSetupParts";
import { termChoices } from "./setupChoices";

export function TermChoice({ terms, term, onPick }: { terms: string[]; term: string; onPick: (term: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <TermLegend>Term you are teaching now</TermLegend>
      <ToggleGroup
        value={[term]}
        onValueChange={(next) => next[0] && onPick(next[0])}
        className="mt-2 flex-wrap gap-2"
      >
        {termChoices(terms, term).map((choice) => (
          <ToggleGroupItem key={choice.term} value={choice.term} className={choice.className}>
            {choice.term}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}
