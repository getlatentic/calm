import { useState } from "react";

import { H2CandidateDrafts } from "../services/h2Rating";
import { firstUnratedIndex, H2Candidate, H2Section, initiallyRevealed } from "./h2Progress";

export type H2Navigation = ReturnType<typeof useH2Navigation>;

/** Which step the rater is on, which sections show their scoring controls, and the pending skip warning. */
export function useH2Navigation(
  sections: H2Section[],
  candidates: H2Candidate[],
  seed: H2CandidateDrafts
) {
  const [activeIndex, setActiveIndex] = useState(() =>
    firstUnratedIndex(sections, candidates, seed)
  );
  const [revealed, setRevealed] = useState<Partial<Record<string, boolean>>>(() => initiallyRevealed(sections, candidates, seed));
  const [warningFor, setWarningFor] = useState<null | string>(null);

  return {
    activeIndex,
    isRevealed: (sectionId: string) => Boolean(revealed[sectionId]),
    showsWarning: (sectionId: string) => warningFor === sectionId,
    warn: setWarningFor,
    goTo: (index: number) => {
      setWarningFor(null);
      setActiveIndex(index);
    },
    reveal: (sectionId: string) => {
      setWarningFor(null);
      setRevealed((current) => ({ ...current, [sectionId]: true }));
    },
  };
}
