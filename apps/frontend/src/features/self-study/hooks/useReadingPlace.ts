import { useEffect, useRef, useState, type RefObject } from "react";

import { recordReading } from "@/features/self-study/api/selfStudy";

/**
 * Which section the guest is reading, and how far they have got. In the scrolling view the
 * section is the one highest on screen; the slides view sets it directly. The furthest point is
 * kept on the server so a teacher can see whether notes are read.
 */
export function useReadingPlace(sessionId: string, pane: RefObject<HTMLElement | null>, sections: number, active: boolean) {
  const [section, setSection] = useState(0);
  const furthest = useRef(0);

  useEffect(() => {
    const root = pane.current;
    if (!active || root === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).map((entry) => Number((entry.target as HTMLElement).dataset.sectionIndex));
        if (visible.length > 0) setSection(Math.min(...visible));
      },
      { rootMargin: "0px 0px -55% 0px" },
    );
    root.querySelectorAll("[data-section-index]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [pane, active, sections]);

  useEffect(() => {
    if (!active || section + 1 <= furthest.current) return;
    furthest.current = section + 1;
    void recordReading(sessionId, furthest.current).catch(() => undefined);
  }, [active, section, sessionId]);

  return { section, setSection };
}
