import { ErrorText } from "@/shared/components/ui/Text";

import type { PendingChoice } from "../lib/reuseChoice";

import { CurriculumChoices } from "./CurriculumChoices";

/** What stands under the plan picker after a try at reusing: the choices still to make, or why it failed. */
export function ReuseFeedback({
  pending,
  chosen,
  onChoose,
  failure,
}: {
  chosen: Record<string, string>;
  failure: null | { message: string };
  onChoose: (lessonObjectiveId: string, curriculumObjectiveId: string) => void;
  pending: null | PendingChoice;
}) {
  return (
    <>
      {pending && (
        <CurriculumChoices
          choices={pending.choices}
          chosen={chosen}
          unmapped={pending.unmapped}
          onChoose={onChoose}
        />
      )}
      {failure && <ErrorText role="alert">{failure.message}</ErrorText>}
    </>
  );
}
