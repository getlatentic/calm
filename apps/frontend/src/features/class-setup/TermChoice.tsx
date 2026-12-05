import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { TermLegend } from "./ClassSetupParts";
import { termChoices } from "./setupChoices";

export function TermChoice({ terms, term, onPick }: { onPick: (term: string) => void; term: string; terms: string[]; }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <TermLegend>Term you are teaching now</TermLegend>
      <ToggleGroup
        className="mt-2 flex-wrap gap-2"
        value={[term]}
        onValueChange={(next) => next[0] && onPick(next[0])}
      >
        {termChoices(terms, term).map((choice) => (
          <ToggleGroupItem key={choice.term} className={choice.className} value={choice.term}>
            {choice.term}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}
