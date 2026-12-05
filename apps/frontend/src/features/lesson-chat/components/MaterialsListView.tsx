import { MutedText } from "@/shared/components/ui/Text";

import type { Material } from "../lib/attachments";
import { nothingMadeText, type PaneMaking } from "../lib/materialsPaneView";
import { MaterialCard } from "./MaterialCard";
import { MaterialList, MaterialsLayout } from "./MaterialList";
import { NotMade } from "./NotMade";

function MadeMaterials({
  materials,
  emptyText,
  onOpen,
  onChange,
}: {
  materials: readonly Material[];
  emptyText: string;
  onOpen: (contentId: string, version: number) => void;
  onChange: (contentId: string, version: number) => void;
}) {
  if (materials.length === 0) return <MutedText>{emptyText}</MutedText>;
  return (
    <MaterialList>
      {materials.map((material) => (
        <MaterialCard
          key={material.contentId}
          material={material}
          onOpen={() => onOpen(material.contentId, material.newestVersion)}
          onChange={() => onChange(material.contentId, material.newestVersion)}
        />
      ))}
    </MaterialList>
  );
}

/** The lesson's materials, what it can still have, and what waits on the plan. */
export function MaterialsListView({
  materials,
  making,
  onOpen,
  onChange,
}: {
  materials: readonly Material[];
  making: PaneMaking;
  onOpen: (contentId: string, version: number) => void;
  onChange: (contentId: string, version: number) => void;
}) {
  const { toMake, planState, onMake } = making;
  const emptyText = nothingMadeText(toMake.length > 0);
  const planIsDraft = planState === "draft";
  return (
    <MaterialsLayout>
      <MadeMaterials materials={materials} emptyText={emptyText} onOpen={onOpen} onChange={onChange} />
      {planIsDraft && (
        <MutedText size="xs" className="mt-4">
          Read the plan and approve it, and the other materials can be made.
        </MutedText>
      )}
      <NotMade toMake={toMake} onMake={onMake} />
    </MaterialsLayout>
  );
}
