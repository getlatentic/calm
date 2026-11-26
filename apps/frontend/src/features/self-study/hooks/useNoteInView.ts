import { useEffect, useRef, useState, type RefObject } from "react";

/** How much of the note must be on screen for it to count as in view. */
const IN_VIEW = 0.25;

function inView(element: HTMLElement): boolean {
  const r = element.getBoundingClientRect();
  const visible = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
  return visible >= Math.min(r.height, window.innerHeight) * IN_VIEW;
}

/**
 * Whether the learner has seen the note yet, and a way to start something only once the note is
 * on screen: on a narrow screen the note sits below the chat, so it is scrolled into view first.
 */
export function useNoteInView(note: RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(false);
  const waiting = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const element = note.current;
    if (element === null || seen) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && setSeen(true), { threshold: IN_VIEW });
    observer.observe(element);
    return () => observer.disconnect();
  }, [note, seen]);

  useEffect(() => () => waiting.current?.disconnect(), []);

  /** Runs `start` now if the note is on screen; otherwise brings the note into view and runs it then. */
  const whenInView = (start: () => void) => {
    const element = note.current;
    if (element === null || inView(element)) {
      start();
      return;
    }
    waiting.current?.disconnect();
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        start();
      },
      { threshold: IN_VIEW },
    );
    waiting.current = observer;
    observer.observe(element);
    element.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return { seen, whenInView };
}
