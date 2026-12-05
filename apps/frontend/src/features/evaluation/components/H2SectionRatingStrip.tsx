import { Control, Controller, FieldPath } from "react-hook-form";

import {
  H2_FIELD_COPY,
  H2_MISCONCEPTION_OPTIONS,
  H2_SCORE_OPTIONS,
  H2RubricFormValues,
  H2ScaleValue,
  H2SectionFieldPrefix,
} from "../services/h2Rating";
import { CompactScoreField } from "./CompactScoreField";

type H2SectionRatingStripProps = {
  control: Control<H2RubricFormValues>;
  /** Field-name prefix addressing one section's draft, e.g. `section_scores.step-1`. */
  namePrefix: H2SectionFieldPrefix;
};

type Dimension = keyof typeof H2_FIELD_COPY;

const SCALE_DIMENSIONS: Dimension[] = [
  "learner_state_suitability",
  "scaffolding_appropriateness",
  "challenge_calibration",
];

const toScale = (nextValue: number | string) => nextValue as H2ScaleValue;
const toScaleOrNa = (nextValue: number | string) =>
  nextValue === "na" ? "na" : (Number(nextValue) as H2ScaleValue);

function DimensionField({
  control,
  namePrefix,
  dimension,
  options = H2_SCORE_OPTIONS,
  parse = toScale,
}: H2SectionRatingStripProps & {
  dimension: Dimension;
  options?: typeof H2_MISCONCEPTION_OPTIONS | typeof H2_SCORE_OPTIONS;
  parse?: (nextValue: number | string) => "na" | H2ScaleValue;
}) {
  return (
    <Controller
      control={control}
      name={`${namePrefix}.${dimension}` as FieldPath<H2RubricFormValues>}
      render={({ field }) => (
        <CompactScoreField
          description={H2_FIELD_COPY[dimension].description}
          label={H2_FIELD_COPY[dimension].label}
          options={options}
          value={field.value as unknown as "na" | H2ScaleValue | undefined}
          onChange={(nextValue) => field.onChange(parse(nextValue))}
        />
      )}
    />
  );
}

/**
 * Renders the five-dimension H2 rating strip (Fit / Support / Challenge /
 * Misconception / Goal) bound to one section's draft via the given field-name
 * prefix. Rendered once per blinded candidate.
 */
export function H2SectionRatingStrip({ control, namePrefix }: H2SectionRatingStripProps) {
  return (
    <div className="space-y-3">
      {SCALE_DIMENSIONS.map((dimension) => (
        <DimensionField key={dimension} control={control} dimension={dimension} namePrefix={namePrefix} />
      ))}
      <DimensionField
        control={control}
        dimension="misconception_support"
        namePrefix={namePrefix}
        options={H2_MISCONCEPTION_OPTIONS}
        parse={toScaleOrNa}
      />
      <DimensionField control={control} dimension="objective_preservation" namePrefix={namePrefix} />
    </div>
  );
}
