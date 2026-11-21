import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import type { Attached, Material } from "../lib/attachments";
import { MaterialDetail } from "./MaterialDetail";

const state = (material: Material): string =>
  material.approvedVersion === null
    ? `v${material.newestVersion} · draft`
    : material.newestVersion > material.approvedVersion
      ? `v${material.approvedVersion} approved · v${material.newestVersion} waiting`
      : `v${material.approvedVersion} approved`;

function MaterialCard({
  material,
  onOpen,
  onChange,
}: {
  material: Material;
  onOpen: () => void;
  onChange: () => void;
}) {
  return (
    <li className="rounded-xl border border-border bg-card px-4 py-3" data-material={material.contentId}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold text-foreground">{material.label}</h3>
        {material.approvedVersion !== null ? <Badge variant="success">Approved</Badge> : <Badge variant="outline">Draft</Badge>}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{state(material)}</p>
      <div className="mt-2 flex gap-2">
        <Button size="xs" variant="outline" onClick={onOpen} data-testid={`open-${material.contentId}`}>
          Open
        </Button>
        <Button size="xs" variant="ghost" onClick={onChange}>
          Change
        </Button>
      </div>
    </li>
  );
}

/**
 * The materials of the lesson beside its chats: each with what it is at; one opened shows its
 * page, its versions, and the chat that made each.
 */
export function MaterialsPane({
  materials,
  isLoading,
  open,
  chatNameOf,
  onOpen,
  onClose,
  onChange,
}: {
  materials: readonly Material[];
  isLoading: boolean;
  /** The material and version open, if one is. */
  open: Attached | null;
  chatNameOf: (chatId: string) => string | null;
  onOpen: (contentId: string, version: number) => void;
  onClose: () => void;
  /** Attach a version of a material to the next message. */
  onChange: (contentId: string, version: number) => void;
}) {
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading the materials…</p>;
  const opened = open ? materials.find((m) => m.contentId === open.contentId) : undefined;
  if (open && opened) {
    return (
      <MaterialDetail
        material={opened}
        version={open.version}
        chatNameOf={chatNameOf}
        onVersion={(version) => onOpen(open.contentId, version)}
        onBack={onClose}
        onChange={(version) => onChange(open.contentId, version)}
      />
    );
  }
  if (materials.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing is made for this lesson yet. Ask for a material in the chat.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {materials.map((material) => (
        <MaterialCard
          key={material.contentId}
          material={material}
          onOpen={() => onOpen(material.contentId, material.newestVersion)}
          onChange={() => onChange(material.contentId, material.newestVersion)}
        />
      ))}
    </ul>
  );
}
