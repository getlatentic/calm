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
  pending: PendingChoice | null;
  chosen: Record<string, string>;
  onChoose: (lessonObjectiveId: string, curriculumObjectiveId: string) => void;
  failure: { message: string } | null;
}) {
  return (
    <>
      {pending && (
        <CurriculumChoices
          unmapped={pending.unmapped}
          choices={pending.choices}
          chosen={chosen}
          onChoose={onChoose}
        />
      )}
      {failure && <ErrorText role="alert">{failure.message}</ErrorText>}
    </>
  );
}
