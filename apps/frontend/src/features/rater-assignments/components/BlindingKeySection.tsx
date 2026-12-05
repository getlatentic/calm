import { Button } from "@/shared/components/ui/button";


import { useBlindingKeyDownload } from "../hooks/useBlindingKeyDownload";
import { AssignmentSection, ButtonRow, Description, ErrorText } from "./AssignmentParts";

/** RESEARCHER-ONLY: the candidate-label to condition key; it unblinds the study, so raters never get it. */
export function BlindingKeySection({ experimentId }: { experimentId: string }) {
  const key = useBlindingKeyDownload(experimentId);
  const download = () => {
    key.download().catch(() => undefined);
  };

  return (
    <AssignmentSection title="Blinding key (researcher only)">
      <Description>
        Printed worksheets show only anonymous candidate labels. This CSV maps each
        assigned rater&apos;s &quot;Candidate A/B/…&quot; back to the real condition
        (C0–C3 / P0–P1) for transcribing offline ratings.{" "}
        <strong>Never share it with raters.</strong>
      </Description>
      <ButtonRow>
        <Button
          className="px-3 font-semibold"
          disabled={key.isDownloading}
          onClick={download}
        >
          {key.buttonLabel}
        </Button>
        {key.hasError && <ErrorText>{key.error}</ErrorText>}
      </ButtonRow>
    </AssignmentSection>
  );
}
