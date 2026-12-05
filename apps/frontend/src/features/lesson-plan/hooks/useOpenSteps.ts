import { useState } from "react";

/** Which steps of a plan are open: the first at the start, then as the reader opens and closes them. */
export function useOpenSteps(stepIds: readonly string[]) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(stepIds.slice(0, 1)));
  return {
    isOpen: (stepId: string) => open.has(stepId),
    allOpen: stepIds.every((stepId) => open.has(stepId)),
    setStep: (stepId: string, isOpen: boolean) =>
      setOpen((current) => {
        const next = new Set(current);
        if (isOpen) {
          next.add(stepId);
        } else {
          next.delete(stepId);
        }
        return next;
      }),
    setAll: (isOpen: boolean) => setOpen(isOpen ? new Set(stepIds) : new Set()),
  };
}
