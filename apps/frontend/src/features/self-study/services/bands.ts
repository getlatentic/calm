/** How a band is named to a learner, as the level their note starts at, and what the note does. */
export type BandCopy = { label: string; plan: string; meter: number };

const COPY: Record<string, BandCopy> = {
  remediate: { label: "Back to basics", plan: "the basics, with worked examples.", meter: 1 },
  reinforce: { label: "Examples and practice", plan: "worked examples and practice on the steps that tend to slip.", meter: 2 },
  extend: { label: "Going further", plan: "harder practice that goes further.", meter: 3 },
};

/** The learner-facing words for a band; null for a band the app does not know. */
export function bandCopy(band: string | null | undefined): BandCopy | null {
  return band ? (COPY[band] ?? null) : null;
}
