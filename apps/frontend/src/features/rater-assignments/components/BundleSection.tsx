import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";

import type { RaterOption } from "../types";

import { useBundleForm } from "../hooks/useBundleForm";
import {
  ActionRow,
  AssignmentSection,
  Description,
  ErrorText,
  SuccessText,
} from "./AssignmentParts";
import { RaterSelect } from "./RaterPicker";

/** One action assigns a rater to the lesson and every focal case; run it once per rater. */
export function BundleSection({
  experimentId,
  raters,
}: {
  experimentId: string;
  raters: RaterOption[];
}) {
  const form = useBundleForm(experimentId);

  return (
    <AssignmentSection title="Assign to whole experiment">
      <Description>
        One action assigns the selected rater to the H1 lesson and every H2 focal
        learner (optionally every audit item). Repeat per rater — three raters give
        every candidate its three expert ratings.
      </Description>
      <ActionRow>
        <RaterSelect options={raters} value={form.selectedRater} onChange={form.setRaterId} />
        <Label className="font-normal text-muted-foreground">
          <Checkbox
            checked={form.includeAudit}
            onCheckedChange={(checked) => form.setIncludeAudit(checked)}
          />
          Include audit items
        </Label>
        <Button
          className="px-3 font-semibold"
          disabled={form.assignDisabled}
          onClick={form.submit}
        >
          {form.assignLabel}
        </Button>
        {form.isSuccess && <SuccessText>{form.summary}</SuccessText>}
        {form.isError && <ErrorText>{form.errorText}</ErrorText>}
      </ActionRow>
    </AssignmentSection>
  );
}
