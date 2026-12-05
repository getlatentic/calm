import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Stack } from "@/shared/components/ui/Layout";
import { ErrorText } from "@/shared/components/ui/Text";

import { useWithdrawApproval } from "../hooks/useWithdrawApproval";
import { MadeMaterialList, ReasonField, WithdrawActions, WithdrawNote } from "./WithdrawParts";

/** Taking an approval back: what it leaves as it is, the materials made from it, and why. */
export function WithdrawApproval({
  planVersionId,
  isOpen,
  onClose,
  isPending,
  error,
  onWithdraw,
}: {
  error: null | string;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onWithdraw: (reason: string) => void;
  planVersionId: string;
}) {
  const form = useWithdrawApproval({ planVersionId, onClose, onWithdraw });

  return (
    <Dialog open={isOpen} onOpenChange={form.closeWhenShut}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Withdraw approval?</DialogTitle>
        </DialogHeader>
        <Stack gap={4}>
          <WithdrawNote />
          <MadeMaterialList rows={form.rows} />
          <ReasonField reason={form.reason} onReason={form.setReason} />
          {error && <ErrorText size="xs">{error}</ErrorText>}
          <WithdrawActions
            isPending={isPending}
            withdrawDisabled={form.reasonTooShort}
            onKeep={onClose}
            onWithdraw={form.withdraw}
          />
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
