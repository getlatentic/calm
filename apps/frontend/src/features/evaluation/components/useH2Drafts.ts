import { useState } from "react";
import { Control, useWatch } from "react-hook-form";

import { H2CandidateDrafts, H2RubricFormValues } from "../services/h2Rating";
import { liveDraft, withLiveSection } from "./h2Payload";
import { H2Candidate } from "./h2Progress";

/**
 * Every candidate's draft for every section. The stepper mounts only the active
 * section's score fields, so the watch sees one section; the other sections wait
 * here until the rater leaves the active one and its live values are committed.
 */
export function useH2Drafts(
  control: Control<H2RubricFormValues>,
  candidates: H2Candidate[],
  seed: H2CandidateDrafts
) {
  const [accumulated, setAccumulated] = useState(seed);
  const watched = useWatch({ control, name: "candidate_scores" });

  return {
    accumulated,
    commit: setAccumulated,
    liveDraft: (candidateKey: string, sectionKey: string) =>
      liveDraft(accumulated, watched, candidateKey, sectionKey),
    withLiveSection: (sectionKey: string) =>
      withLiveSection(accumulated, watched, candidates, sectionKey),
  };
}
