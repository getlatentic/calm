import { useState } from "react";

import { useContentTypes, useLessonContent } from "@/features/content/hooks/useContent";

import { classMaterialRowsOf } from "../lib/madeMaterialRows";
import { reasonIsTooShort, reasonTextOf } from "../lib/withdrawReason";

/** Withdrawing a plan's approval: the materials made from it, the reason being written, and sending it. */
export function useWithdrawApproval({
  planVersionId,
  onClose,
  onWithdraw,
}: {
  onClose: () => void;
  onWithdraw: (reason: string) => void;
  planVersionId: string;
}) {
  const [reason, setReason] = useState("");
  const types = useContentTypes().data ?? [];
  const content = useLessonContent(planVersionId).data ?? [];

  return {
    rows: classMaterialRowsOf(content, types),
    reason,
    setReason,
    reasonTooShort: reasonIsTooShort(reason),
    withdraw: () => onWithdraw(reasonTextOf(reason)),
    closeWhenShut: (open: boolean) => {
      if (!open) {
        onClose();
      }
    },
  };
}
