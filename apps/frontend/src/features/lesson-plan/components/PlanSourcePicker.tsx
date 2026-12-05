import type { PlanSource } from "../api/reusePlan";
import { usePlanSourceChoice, type SourceMode } from "../hooks/usePlanSourceChoice";
import { PlanSourceFields } from "./PlanSourceFields";
import { ModeButton, ModeGroup, PickerLayout } from "./SourcePickerParts";

const MODES: { mode: SourceMode; label: string; hint: string }[] = [
  {
    mode: "lesson",
    label: "Another lesson's plan",
    hint: "An approved plan from a lesson of any class",
  },
  {
    mode: "file",
    label: "A plan file",
    hint: "A lesson plan saved as a JSON file",
  },
];

/** Choose the plan to reuse: the approved plan of another lesson, or a plan file. One at a time. */
export function PlanSourcePicker({
  onChange,
  allowFile = true,
  exceptLessonId,
}: {
  onChange: (source: PlanSource | null) => void;
  /** The lesson the plan is for, which is not offered as its own source. */
  exceptLessonId?: string;
  /** Whether a plan file can be chosen too; a lesson note is copied from a saved plan only. */
  allowFile?: boolean;
}) {
  const choice = usePlanSourceChoice({ onChange, exceptLessonId });
  const modeIsChosen = (mode: SourceMode) => choice.mode === mode;

  return (
    <PickerLayout>
      {allowFile && (
        <ModeGroup label="Where the plan comes from">
          {MODES.map(({ mode, label, hint }) => (
            <ModeButton
              key={mode}
              active={modeIsChosen(mode)}
              label={label}
              hint={hint}
              onClick={() => choice.chooseMode(mode)}
            />
          ))}
        </ModeGroup>
      )}
      <PlanSourceFields choice={choice} allowFile={allowFile} />
    </PickerLayout>
  );
}
