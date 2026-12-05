import type { ClassBand } from "../types";

/** The words a teacher reads for each band. */
export const BAND_LABEL: Record<ClassBand, string> = {
  remediate: "Needs more practice",
  reinforce: "On track",
  extend: "Ready for extension",
};

/** Greatest need first. */
export const BAND_ORDER: ClassBand[] = ["remediate", "reinforce", "extend"];

/** An objective's band as a standing: a gap to close, on track, or a strength. */
export const STANDING_LABEL: Record<ClassBand, string> = {
  remediate: "Gap",
  reinforce: "On track",
  extend: "Strength",
};

/**
 * How each band is marked: red for a gap, grey on track, outlined when ready for more.
 *  Green stays for approved.
 */
export const BAND_BADGE: Record<ClassBand, "destructive" | "outline" | "secondary"> = {
  remediate: "destructive",
  reinforce: "secondary",
  extend: "outline",
};

/** The fill of a score's bar, by its band. */
export const BAND_FILL: Record<ClassBand, string> = {
  remediate: "bg-destructive",
  reinforce: "bg-muted-foreground/50",
  extend: "bg-primary",
};
