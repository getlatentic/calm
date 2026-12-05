import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import type { OnBehalfItem } from "../api/onBehalf";

import { QuestionBox, Stack } from "./ResponseParts";

/** Each multiple-choice item with the option the student chose. */
export function ChosenAnswers({
  items,
  answers,
  onChoose,
}: {
  answers: Record<string, string>;
  items: OnBehalfItem[];
  onChoose: (itemId: string, option: string) => void;
}) {
  const rows = items.map((item, index) => ({
    item,
    legend: `${index + 1}. ${item.stem}`,
    chosen: answers[item.item_id] ?? null,
  }));
  return (
    <Stack gap={4}>
      {rows.map(({ item, legend, chosen }) => (
        <QuestionBox key={item.item_id} legend={legend}>
          <RadioGroup
            className="flex flex-wrap gap-3"
            value={chosen}
            onValueChange={(key) => onChoose(item.item_id, key as string)}
          >
            {Object.entries(item.options).map(([key, label]) => (
              <Label key={key} className="gap-1 font-normal text-muted-foreground">
                <RadioGroupItem value={key} />
                <span className="font-semibold">{key}.</span> {label}
              </Label>
            ))}
          </RadioGroup>
        </QuestionBox>
      ))}
    </Stack>
  );
}
