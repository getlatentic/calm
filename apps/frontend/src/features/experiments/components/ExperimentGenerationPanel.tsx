import type { GenerationPanelProps } from "./generation/types";

import { GeneratedPanel } from "./generation/GeneratedPanel";
import { NotGeneratedPanel } from "./generation/NotGeneratedPanel";

/**
 * State-aware generation control. H1's C0–C3 are NOT researcher-triggered here:
 * they generate together with the class revision note when the *teacher* runs
 * "Create the class revision note" on their lesson-prep page, so this researcher
 * lab only *reports* H1 state — it offers no launch or retry. H2 (personalisation)
 * IS researcher-triggered. Once generated, C0–C3 are frozen (only C4 re-iterates,
 * via the teacher gate); H2 keeps a guarded re-generate.
 */
export function ExperimentGenerationPanel(props: GenerationPanelProps) {
  const { latest, ...rest } = props;
  return latest == null ? (
    <NotGeneratedPanel
      hypothesis={props.hypothesis}
      isGenerating={props.isGenerating}
      readiness={props.readiness}
      onGenerate={props.onGenerate}
    />
  ) : (
    <GeneratedPanel {...rest} latest={latest} />
  );
}
