import { SEED } from "./seed-ids";

/**
 * Extra changed pixels allowed for one page, keyed by `${role} ${path}`. A page earns an entry
 * only when two captures of the same build differ. Every other page uses the suite default in
 * playwright.visual.config.ts.
 */
export const TOLERANCES: Readonly<Record<string, number>> = {
  // The side navigation labels repaint differently between captures of the 6000 px tall page: 2346 pixels measured.
  [`teacher /app/content/${SEED.content}`]: 4000,
};
