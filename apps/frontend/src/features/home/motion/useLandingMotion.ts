import type { RefObject } from "react";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const EASE = "power2.out";
const ONCE = { start: "top 85%", once: true };

function revealOnScroll(element: Element) {
  gsap.from(element, {
    y: 16,
    autoAlpha: 0,
    duration: 0.6,
    ease: EASE,
    scrollTrigger: { trigger: element, ...ONCE },
  });
}

function fillBars(scope: HTMLElement) {
  scope.querySelectorAll("[data-bar]").forEach((bar) => {
    gsap.from(bar, {
      scaleX: 0,
      duration: 0.9,
      ease: EASE,
      scrollTrigger: { trigger: bar, ...ONCE },
    });
  });
}

/** Counts a figure like "90.8%" up from zero, keeping its decimals and suffix. */
function countUp(scope: HTMLElement) {
  scope.querySelectorAll<HTMLElement>("[data-count]").forEach((element) => {
    const text = element.dataset.count ?? "";
    const target = Number.parseFloat(text);
    const decimals = text.split(".")[1]?.replace(/\D/g, "").length ?? 0;
    const suffix = text.replace(/[\d.,]/g, "");
    const value = { now: 0 };
    gsap.to(value, {
      now: target,
      duration: 0.9,
      ease: EASE,
      scrollTrigger: { trigger: element, ...ONCE },
      onUpdate: () => {
        Object.assign(element, { textContent: `${value.now.toFixed(decimals)}${suffix}` });
      },
    });
  });
}

/**
 * The landing page's motion: the hero comes in, then each card rises once as it scrolls into view,
 * the connectors draw, the bars fill and the headline figure counts up. Nothing moves when the
 * visitor asks for reduced motion.
 */
export function useLandingMotion(scope: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root || typeof window.matchMedia !== "function") {
        return undefined;
      }
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-hero]", {
          y: 16,
          autoAlpha: 0,
          duration: 0.55,
          ease: EASE,
          stagger: 0.1,
        });
        gsap.from("[data-hero-card]", {
          y: 16,
          autoAlpha: 0,
          duration: 0.65,
          ease: EASE,
          delay: 0.25,
        });
        gsap.utils.toArray<Element>("[data-reveal]").forEach(revealOnScroll);
        gsap.from("[data-connector]", {
          scaleX: 0,
          duration: 0.7,
          ease: EASE,
          stagger: 0.15,
          scrollTrigger: { trigger: "#how-it-works", ...ONCE },
        });
        fillBars(root);
        countUp(root);
      });
      return () => media.revert();
    },
    { scope },
  );
}
