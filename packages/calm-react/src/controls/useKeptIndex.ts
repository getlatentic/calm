import { useState } from "react";

import { clampIndex } from "./pageIndex";

/**
 * Which part is shown. The page can keep the index (`controlled`, `onChange`); otherwise the
 * reader keeps its own. Either way a move is reported to the page.
 */
export function useKeptIndex({
  count,
  controlled,
  onChange,
}: {
  count: number;
  controlled?: number;
  onChange?: (index: number) => void;
}) {
  const [kept, setKept] = useState(0);
  const index = clampIndex(controlled ?? kept, count);
  const goTo = (next: number) => {
    setKept(next);
    onChange?.(next);
  };
  return { index, goTo };
}
