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
  emptyText: string;
  materials: readonly Material[];
  onChange: (contentId: string, version: number) => void;
  onOpen: (contentId: string, version: number) => void;
}) {
  if (materials.length === 0) {
    return <MutedText>{emptyText}</MutedText>;
  }
  return (
    <MaterialList>
      {materials.map((material) => (
        <MaterialCard
          key={material.contentId}
          material={material}
          onChange={() => onChange(material.contentId, material.newestVersion)}
          onOpen={() => onOpen(material.contentId, material.newestVersion)}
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
  making: PaneMaking;
  materials: readonly Material[];
  onChange: (contentId: string, version: number) => void;
  onOpen: (contentId: string, version: number) => void;
}) {
  const { toMake, planState, onMake } = making;
  const emptyText = nothingMadeText(toMake.length > 0);
  const planIsDraft = planState === "draft";
  return (
    <MaterialsLayout>
      <MadeMaterials emptyText={emptyText} materials={materials} onChange={onChange} onOpen={onOpen} />
      {planIsDraft && (
        <MutedText className="mt-4" size="xs">
          Read the plan and approve it, and the other materials can be made.
        </MutedText>
      )}
      <NotMade toMake={toMake} onMake={onMake} />
    </MaterialsLayout>
  );
}
