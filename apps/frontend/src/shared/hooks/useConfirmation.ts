import { useState } from "react";

/** The item a person is being asked about, and the three things they can do about it. */
export function useConfirmation<T>(onConfirm: (item: T) => void) {
  const [item, setItem] = useState<null | T>(null);
  const dismiss = () => setItem(null);
  const confirm = () => {
    if (item !== null) {
      onConfirm(item);
    }
    dismiss();
  };
  return { item, ask: setItem, dismiss, confirm };
}
