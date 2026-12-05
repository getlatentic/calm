import { useConfirmRegenerate } from "../../hooks/useConfirmRegenerate";
import { RegenerateLink, ReplaceQuestion } from "./RegenerateParts";

/** H2 is not frozen, so it can be regenerated; the replace is confirmed first. */
export function RegenerateControl({ onGenerate }: { onGenerate: () => void }) {
  const regenerate = useConfirmRegenerate(onGenerate);
  if (!regenerate.confirming) {
    return <RegenerateLink onAsk={regenerate.ask} />;
  }
  return <ReplaceQuestion onCancel={regenerate.cancel} onConfirm={regenerate.confirm} />;
}
