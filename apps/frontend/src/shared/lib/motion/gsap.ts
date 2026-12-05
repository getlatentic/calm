import { useGSAP } from "@gsap/react";
import gsap from "gsap";

// Registered once, here, so every component's useGSAP shares one GSAP instance.
gsap.registerPlugin(useGSAP);

/** Animation runs fully only for people who have not asked their system for reduced motion. */
export const MOTION = {
  full: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
} as const;

export { gsap, useGSAP };
