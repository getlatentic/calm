import { useRef } from "react";
import { ArrowUpIcon } from "lucide-react";

import { gsap, MOTION, useGSAP } from "@/shared/lib/motion/gsap";

/** Seconds per character while the request types itself, and the most a long one may take. */
const PER_CHARACTER = 0.022;
const MAX_TYPING = 1.2;

/**
 * The guided demo's request, typed into the message box and sent, so the guest sees what the demo
 * asks for before the lesson opens. With reduced motion it appears whole and is sent at once.
 */
export function TypedRequest({ text, onSent }: { text: string; onSent: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const typed = useRef<HTMLParagraphElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add({ full: MOTION.full, reduce: MOTION.reduce }, (context) => {
        const line = typed.current;
        if (line === null) return;
        if (context.conditions?.reduce) {
          line.textContent = text;
          gsap.delayedCall(0.2, onSent);
          return;
        }
        const shown = { characters: 0 };
        gsap
          .timeline({ onComplete: onSent })
          .to(shown, {
            characters: text.length,
            duration: Math.min(text.length * PER_CHARACTER, MAX_TYPING),
            ease: "none",
            onUpdate: () => {
              line.textContent = text.slice(0, Math.round(shown.characters));
            },
          })
          .to("[data-send]", { scale: 1.18, backgroundColor: "var(--accent)", color: "#fff", duration: 0.16, yoyo: true, repeat: 1 }, "+=0.15");
      });
      return () => mm.revert();
    },
    { scope: box },
  );
  return (
    <div ref={box} className="grid gap-2 rounded-2xl border border-accent/60 bg-surface px-3.5 py-3" role="status" aria-label={`Sending: ${text}`} data-testid="typed-request">
      <p ref={typed} className="min-h-10 text-sm text-ink" aria-hidden />
      <div className="flex justify-end">
        <span data-send className="grid size-8 place-items-center rounded-full bg-sunken text-ink-2" aria-hidden>
          <ArrowUpIcon className="size-4" />
        </span>
      </div>
    </div>
  );
}
