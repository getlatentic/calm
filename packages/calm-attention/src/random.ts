/** A small seeded generator, so a session's schedule can be replayed exactly. */
export type Random = () => number;

const MODULUS = 2_147_483_647;
const MULTIPLIER = 48_271;
/** Small seeds start near zero; a few discarded draws carry the state clear of that. */
const WARM_UP_DRAWS = 8;

/** Park-Miller: each draw is one multiplication modulo a prime, so the state stays an exact integer. */
export function seeded(seed: number): Random {
  let state = (Math.abs(Math.trunc(seed)) % (MODULUS - 1)) + 1;
  const next: Random = () => {
    state = (state * MULTIPLIER) % MODULUS;
    return state / MODULUS;
  };
  Array.from({ length: WARM_UP_DRAWS }, next);
  return next;
}

/** A seed that is not tied to the learner: it exists to make one session replayable. */
export function freshSeed(): number {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] ?? 1;
}
