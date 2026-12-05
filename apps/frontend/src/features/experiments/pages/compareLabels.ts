export const BAND_LABEL: Record<string, string> = {
  remediate: "Remediate",
  reinforce: "Reinforce",
  extend: "Extend",
  mixed_or_misconception: "Mixed / misconception",
};

/** A learner band's name for display; an unknown band is shown as it arrived. */
export const bandLabel = (band: string): string => BAND_LABEL[band] ?? band;

export const H1_LABEL: Record<string, string> = {
  C0: "C0 · objective only",
  C1: "C1 · lesson steps",
  C2: "C2 · + retrieval",
  C3: "C3 · grounded base",
};

/** An H1 condition's name for display; an unknown code is shown as it arrived. */
export const h1Label = (code: string): string => H1_LABEL[code] ?? code;
