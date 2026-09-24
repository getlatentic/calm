import { DiagnosticItemList } from "@/features/diagnostic-review/components/DiagnosticItemList";
import { DiagnosticPayload } from "@/features/diagnostic-review/types";
import { PackManifestPreview } from "@/features/pack-review/components/PackManifestPreview";
import { PackManifest } from "@/features/pack-review/types";

import { LessonNoteDraftManifest, Material } from "../types";
import { LessonNoteDraftView } from "./LessonNoteDraftView";

/** A material's content, drawn the way its type is read. */
export function MaterialContent({ material }: { material: Material }) {
  switch (material.type) {
    case "revision-pack":
      return <PackManifestPreview manifest={material.content as unknown as PackManifest} />;
    case "class-test":
      return (
        <DiagnosticItemList items={(material.content as unknown as DiagnosticPayload).items} />
      );
    case "lesson-note-draft":
      return (
        <LessonNoteDraftView manifest={material.content as unknown as LessonNoteDraftManifest} />
      );
  }
}
