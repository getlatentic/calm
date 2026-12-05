export type CompactScoreOption = {
  label: string;
  value: number | string;
};

export type ScoreChoice = {
  isSelected: boolean;
  option: CompactScoreOption;
  variant: "default" | "outline";
};

type ScoreValue = number | string | undefined;

export type ScaleEnds = { end: string; start: string; };

/** The words of an option label without its leading number ("1 Poor" is "Poor"). */
export function optionLabelText(label: string): string {
  const trimmed = label.trim();
  const remainder = trimmed.split(" ").slice(1).join(" ");
  return remainder || trimmed;
}

const sameValue = (option: CompactScoreOption, value: ScoreValue) =>
  String(option.value) === String(value);

export function selectedLabel(options: CompactScoreOption[], value: ScoreValue): string {
  return options.find((option) => sameValue(option, value))?.label ?? "Select";
}

export function scoreChoices(options: CompactScoreOption[], value: ScoreValue): ScoreChoice[] {
  return options.map((option) => {
    const isSelected = sameValue(option, value);
    return { option, isSelected, variant: isSelected ? "default" : "outline" };
  });
}

/** The labels under the scale, or null when the options give no range. */
export function scaleEnds(options: CompactScoreOption[]): null | ScaleEnds {
  const first = options.find((option) => optionLabelText(option.label) !== "N/A");
  const last = options.at(-1);
  if (!first || !last) {
    return null;
  }
  return { start: optionLabelText(first.label), end: optionLabelText(last.label) };
}
