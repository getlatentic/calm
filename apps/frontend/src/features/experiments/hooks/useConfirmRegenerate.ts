import { useState } from "react";

/** Whether the replace is being confirmed, and the three things a person can do about it. */
export function useConfirmRegenerate(onGenerate: () => void) {
  const [confirming, setConfirming] = useState(false);
  const ask = () => setConfirming(true);
  const cancel = () => setConfirming(false);
  const confirm = () => {
    setConfirming(false);
    onGenerate();
  };
  return { confirming, ask, cancel, confirm };
}
