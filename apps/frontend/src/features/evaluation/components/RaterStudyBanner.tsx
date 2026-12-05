import { EvaluationMeta } from "../types";
import { Eyebrow } from "./Eyebrow";

/**
 * Slim study-identity banner (institution + study title) shown atop the rater
 * workspace, so the digital experience matches the printed rater packs.
 */
export function RaterStudyBanner({ meta }: { meta?: EvaluationMeta }) {
  if (!meta) {
    return null;
  }

  return (
    <div className="border-b border-border pb-4">
      <Eyebrow size="small" tone="foreground">
        {meta.institution_name}
      </Eyebrow>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{meta.study_title}</p>
    </div>
  );
}
