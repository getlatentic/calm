import { useEffect, useRef } from "react";

import { recordReading } from "@/features/self-study/api/selfStudy";

/** Keeps on the server how far the guest has got, so a teacher can see whether lessons are read. */
export function useReadingPlace(sessionId: string, section: number, active: boolean): void {
  const furthest = useRef(0);
  useEffect(() => {
    if (!active || section + 1 <= furthest.current) {
      return;
    }
    furthest.current = section + 1;
    void recordReading(sessionId, furthest.current).catch(() => undefined);
  }, [active, section, sessionId]);
}
