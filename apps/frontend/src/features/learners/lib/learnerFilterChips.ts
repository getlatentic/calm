import type { Standing } from "../types";

import { BAND_LABEL, BAND_ORDER } from "./bands";

const DOT: Record<Standing, string> = {
  remediate: "bg-destructive",
  reinforce: "bg-muted-foreground/50",
  extend: "bg-primary",
  untested: "bg-border",
};

export type FilterChip = { count: number | undefined; dotClass: string; label: string; standing: Standing; };

const STANDINGS: Standing[] = [...BAND_ORDER, "untested"];

/** One chip for each standing that has learners in it, in the order bands are listed. */
export function filterChips(counts: Record<Standing, number> | undefined): FilterChip[] {
  return STANDINGS.filter((standing) => (counts?.[standing] ?? 0) > 0).map((standing) => ({
    standing,
    label: standing === "untested" ? "Not tested yet" : BAND_LABEL[standing],
    dotClass: DOT[standing],
    count: counts?.[standing],
  }));
}
