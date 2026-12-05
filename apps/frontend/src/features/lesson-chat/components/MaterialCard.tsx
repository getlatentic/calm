import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { MutedText } from "@/shared/components/ui/Text";

import type { Material } from "../lib/attachments";

import { materialState } from "../lib/materialState";
import { ApprovalBadge } from "./ApprovalBadge";

/** One material of the lesson: what it is at, and the buttons to open it or change it. */
export function MaterialCard({
  material,
  onOpen,
  onChange,
}: {
  material: Material;
  onChange: () => void;
  onOpen: () => void;
}) {
  const isApproved = material.approvedVersion !== null;
  return (
    <li
      className="rounded-xl border border-border bg-card px-4 py-3"
      data-material={material.contentId}
    >
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold text-foreground">{material.label}</h3>
        <ApprovalBadge approved={isApproved} />
      </header>
      <MutedText className="mt-0.5" size="xs">
        {materialState(material)}
      </MutedText>
      <ButtonRow className="mt-2" spacing="close">
        <Button data-testid={`open-${material.contentId}`} size="xs" variant="outline" onClick={onOpen}>
          Open
        </Button>
        <Button size="xs" variant="ghost" onClick={onChange}>
          Change
        </Button>
      </ButtonRow>
    </li>
  );
}
