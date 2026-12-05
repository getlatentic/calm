import type { RatedSet } from "@/features/study-ratings/types";

/** Part 1 as a grid: each note, by condition and draw, with the sets that rated it. */
export type Part1Grid = {
  conditions: string[];
  draws: number[];
  ratedBy: (condition: string, draw: number) => RatedSet[];
};

/** One rater's Part 1 load: how many notes, how many came back short, and the dates written. */
export type RaterLoad = {
  dates: string[];
  notes: number;
  rater: string;
  short: number;
};

const compare = <T>(a: T, b: T): number => {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
};

const sorted = <T>(values: Iterable<T>): T[] => [...new Set(values)].sort(compare);

const byRater = (a: RatedSet, b: RatedSet) => a.rater_name.localeCompare(b.rater_name);

/** The items under each key, each group keeping the order its items came in. */
const grouped = (sets: RatedSet[], keyOf: (set: RatedSet) => string): Map<string, RatedSet[]> =>
  sets.reduce((groups, set) => {
    const key = keyOf(set);
    groups.set(key, [...(groups.get(key) ?? []), set]);
    return groups;
  }, new Map<string, RatedSet[]>());

export function part1Grid(sets: RatedSet[]): Part1Grid {
  const part1 = sets.filter((set) => set.part === 1 && set.condition && set.draw);
  const cells = grouped([...part1].sort(byRater), (set) => `${set.condition}|${set.draw}`);
  return {
    conditions: sorted(part1.flatMap((set) => (set.condition ? [set.condition] : []))),
    draws: sorted(part1.flatMap((set) => (set.draw ? [set.draw] : []))),
    ratedBy: (condition, draw) => cells.get(`${condition}|${draw}`) ?? [],
  };
}

export function raterLoads(sets: RatedSet[]): RaterLoad[] {
  const loads = grouped(
    sets.filter((each) => each.part === 1),
    (set) => set.rater_name,
  );
  return [...loads.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([rater, rated]) => ({
      rater,
      notes: rated.length,
      short: rated.filter((set) => set.state !== "complete").length,
      dates: sorted(rated.flatMap((set) => (set.date_completed ? [set.date_completed] : []))),
    }));
}

/** Each learner's Part 2 sets, in rater order. */
export function part2ByLearner(sets: RatedSet[]): Map<string, RatedSet[]> {
  const part2 = sets.filter((set) => set.part === 2 && set.learner_id);
  return grouped([...part2].sort(byRater), (set) => set.learner_id ?? "");
}

/** Which note a Part 2 set showed as Candidate A and which as B, e.g. "A: P1 · B: P0". */
export function candidateOrder(set: RatedSet): null | string {
  if (set.condition === "P1") {
    return "A: P1 · B: P0";
  }
  if (set.condition === "P0") {
    return "A: P0 · B: P1";
  }
  return null;
}

/** The date a set was completed, shown as a tooltip when it has one. */
export const completedTitle = (set: RatedSet): string | undefined => set.date_completed ?? undefined;

/** Where the notes of one condition and draw are read. */
export const conditionHref = (base: string, condition: string, draw: number): string =>
  `${base}/${condition.toLowerCase()}?draw=${draw}`;
