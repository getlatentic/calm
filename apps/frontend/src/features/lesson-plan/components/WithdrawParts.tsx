import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { Label } from "@/shared/components/ui/label";
import { MutedText } from "@/shared/components/ui/Text";
import { Textarea } from "@/shared/components/ui/textarea";

import type { MadeMaterialRow } from "../lib/madeMaterialRows";

import { MadeMaterial, MadeMaterials } from "./MadeMaterials";

/** What withdrawing leaves as it is. */
export function WithdrawNote() {
  return (
    <MutedText>
      Materials already made from this plan, and what students have seen, stay as they are. Nothing
      new can be made until a plan is approved again.
    </MutedText>
  );
}

/** The materials already made from the plan; nothing when none were. */
export function MadeMaterialList({ rows }: { rows: MadeMaterialRow[] }) {
  if (rows.length === 0) return null;
  return (
    <MadeMaterials>
      {rows.map((row) => (
        <MadeMaterial key={row.id} name={row.name} standing={row.standing} />
      ))}
    </MadeMaterials>
  );
}

/** Where the teacher says why the approval is taken back. */
export function ReasonField({
  reason,
  onReason,
}: {
  onReason: (reason: string) => void;
  reason: string;
}) {
  return (
    <>
      <Label className="font-semibold text-foreground" htmlFor="withdraw-reason">
        Why? Your reason is kept with it.
      </Label>
      <Textarea
        id="withdraw-reason"
        rows={2}
        value={reason}
        onChange={(event) => onReason(event.target.value)}
      />
    </>
  );
}

/** Keep the approval, or withdraw it. */
export function WithdrawActions({
  isPending,
  withdrawDisabled,
  onKeep,
  onWithdraw,
}: {
  isPending: boolean;
  onKeep: () => void;
  onWithdraw: () => void;
  withdrawDisabled: boolean;
}) {
  return (
    <ButtonRow spacing="close">
      <Button size="sm" variant="secondary" onClick={onKeep}>
        Keep approved
      </Button>
      <Button disabled={withdrawDisabled} isLoading={isPending} size="sm" onClick={onWithdraw}>
        Withdraw approval
      </Button>
    </ButtonRow>
  );
}
