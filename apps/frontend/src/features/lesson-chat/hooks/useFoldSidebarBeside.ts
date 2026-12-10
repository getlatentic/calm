import { useEffect, useEffectEvent } from "react";

import { useSidebar } from "@/shared/components/ui/sidebar";
import { LG_UP, useMediaQuery } from "@/shared/hooks/useMediaQuery";

/**
 * Folds the sidebar to its rail while the board is beside the chat, so the steps have the room,
 * and opens it again when the board goes if it was open before. She can still open it from the rail.
 * On a narrower screen the board is a tab, so the sidebar stays as it is.
 */
export function useFoldSidebarBeside(hasBoard: boolean) {
  const { open, setOpen } = useSidebar();
  const wide = useMediaQuery(LG_UP);
  const beside = hasBoard && wide;
  const fold = useEffectEvent((): boolean => {
    if (!open) {
      return false;
    }
    setOpen(false);
    return true;
  });
  const unfold = useEffectEvent(() => setOpen(true));

  useEffect(() => {
    if (!beside || !fold()) {
      return undefined;
    }
    return unfold;
  }, [beside]);
}
