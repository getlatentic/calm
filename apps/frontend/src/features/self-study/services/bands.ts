/** How a band is named to a learner, and what their note does about it. */
export type BandCopy = { label: string; plan: string; meter: number };

const COPY: Record<string, BandCopy> = {
  remediate: { label: "Needs more practice", plan: "starting from the basics, with worked examples.", meter: 1 },
  reinforce: { label: "On track", plan: "worked examples and practice on the steps that tend to slip.", meter: 2 },
  extend: { label: "Ready for extension", plan: "going further, with harder practice.", meter: 3 },
};

/** The learner-facing words for a band; null for a band the app does not know. */
export function bandCopy(band: string | null | undefined): BandCopy | null {
  return band ? (COPY[band] ?? null) : null;
}
