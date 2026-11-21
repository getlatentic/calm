import { useState } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import type { Material } from "../lib/attachments";
import { VersionList } from "./VersionList";

const state = (material: Material): string =>
  material.approvedVersion === null
    ? `v${material.newestVersion} · draft`
    : material.newestVersion > material.approvedVersion
      ? `v${material.approvedVersion} approved · v${material.newestVersion} waiting`
      : `v${material.approvedVersion} approved`;

function MaterialCard({
  material,
  onChange,
}: {
  material: Material;
  onChange: (version: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border border-border bg-background px-4 py-3" data-material={material.contentId}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold text-foreground">{material.label}</h3>
        {material.approvedVersion !== null ? <Badge variant="success">Approved</Badge> : <Badge variant="outline">Draft</Badge>}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{state(material)}</p>
      <div className="mt-2 flex gap-2">
        <Button size="xs" variant="outline" onClick={() => onChange(material.newestVersion)}>
          Change
        </Button>
        <Button size="xs" variant="ghost" aria-expanded={open} onClick={() => setOpen((now) => !now)}>
          {open ? "Hide versions" : "Versions"}
        </Button>
      </div>
      {open ? (
        <div className="mt-2">
          <VersionList contentId={material.contentId} onChange={onChange} />
        </div>
      ) : null}
    </li>
  );
}

/** The materials of the lesson beside its chats: what each is at, and every version of it. */
export function MaterialsPane({
  materials,
  isLoading,
  onChange,
}: {
  materials: readonly Material[];
  isLoading: boolean;
  /** Attach a version of a material to the next message. */
  onChange: (contentId: string, version: number) => void;
}) {
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading the materials…</p>;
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
          onChange={(version) => onChange(material.contentId, version)}
        />
      ))}
    </ul>
  );
}
