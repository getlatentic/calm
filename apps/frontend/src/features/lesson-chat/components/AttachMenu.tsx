import { PaperclipIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import { attachable, type Attached, isAttached, type Material } from "../lib/attachments";
import { versionTag } from "../lib/versionTag";

/**
 * The materials of the lesson, to attach to the next message: the version learners see and the
 * newest, so the agent changes the one she means.
 */
export function AttachMenu({
  materials,
  attached,
  onToggle,
}: {
  attached: readonly Attached[];
  materials: readonly Material[];
  onToggle: (item: Attached) => void;
}) {
  if (materials.length === 0) {
    return null;
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label="Attach a material"
            className="rounded-full text-muted-foreground"
            size="icon-sm"
            variant="ghost"
          />
        }
      >
        <PaperclipIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        {materials.map((material) => (
          <DropdownMenuGroup key={material.contentId}>
            <DropdownMenuLabel>{material.label}</DropdownMenuLabel>
            {attachable(material).map(({ version, approved }) => {
              const item = { contentId: material.contentId, version };
              return (
                <DropdownMenuCheckboxItem
                  key={version}
                  checked={isAttached(attached, item)}
                  data-testid={`attach-${material.contentId}-${version}`}
                  onCheckedChange={() => onToggle(item)}
                >
                  v{version}
                  {versionTag(approved, version, material.newestVersion)}
                </DropdownMenuCheckboxItem>
              );
            })}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
