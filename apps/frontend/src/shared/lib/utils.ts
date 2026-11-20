import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** The colours the theme in ``styles/globals.css`` names (its ``--color-*``), so a later ``border-line-2`` replaces an earlier ``border-transparent``. */
export const THEME_COLORS = [
  "bg",
  "surface",
  "sunken",
  "panel",
  "ink",
  "ink-2",
  "muted",
  "faint",
  "accent",
  "accent-bright",
  "accent-deep",
  "accent-soft",
  "accent-line",
  "sky",
  "sky-deep",
  "sky-wave",
  "line",
  "line-2",
  "success",
  "success-tint",
  "success-ink",
  "info",
  "info-tint",
  "info-ink",
  "warning",
  "warning-tint",
  "warning-ink",
  "danger",
  "danger-tint",
  "danger-ink",
  "growth",
  "growth-soft",
  "growth-ink",
  "shadow",
  "border",
  "background",
  "foreground",
  "muted-foreground",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
];

/** Radii the theme adds to Tailwind's own. */
export const THEME_RADII = ["control"];

const twMerge = extendTailwindMerge({
  extend: { theme: { color: THEME_COLORS, radius: THEME_RADII } },
});

/** Join class names, the later Tailwind class winning over an earlier one it conflicts with. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
