import { Card, CardContent } from "@/shared/components/ui/card";

import { reviewPackView, stepAnchor } from "../services/reviewPackView";
import { EvaluationReviewPackManifest } from "../types";
import { MisconceptionList, PackHeader, SectionJumpList, StepList } from "./ReviewPackParts";
import { ReviewPackStepCard } from "./ReviewPackStepCard";

type ReviewPackPreviewProps = {
  /** The pack's heading above its steps; left out when the page already names it. */
  label?: string;
  /** Any pack-shaped object carrying a manifest (full packs or blinded candidates). */
  pack: { manifest: EvaluationReviewPackManifest };
  tone?: "base" | "candidate";
  showStepNavigator?: boolean;
  anchorPrefix?: string;
};

/** Renders a full review pack in a read-only layout suitable for rating. */
export function ReviewPackPreview({
  label,
  pack,
  tone = "candidate",
  showStepNavigator = false,
  anchorPrefix = "review-pack",
}: ReviewPackPreviewProps) {
  const {manifest} = pack;
  const view = reviewPackView(manifest, showStepNavigator);
  const anchorOf = (index: number) => stepAnchor(anchorPrefix, index);

  return (
    <Card>
      <CardContent className="space-y-6">
        <PackHeader label={label} heading={view.heading} meta={view.meta} />
        {view.showNavigator && <SectionJumpList steps={manifest.steps} anchorOf={anchorOf} />}
        {view.hasMisconceptions && <MisconceptionList items={view.misconceptions} />}
        <StepList>
          {manifest.steps.map((step, index) => (
            <ReviewPackStepCard
              key={step.step_id}
              anchorId={anchorOf(index)}
              step={step}
              tone={tone}
            />
          ))}
        </StepList>
      </CardContent>
    </Card>
  );
}
