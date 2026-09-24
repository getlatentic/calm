import { DiagnosticItemList } from "@/features/diagnostic-review/components/DiagnosticItemList";
import { DiagnosticPayload } from "@/features/diagnostic-review/types";
import { PackManifestPreview } from "@/features/pack-review/components/PackManifestPreview";
import { PackManifest } from "@/features/pack-review/types";

import { LessonNoteDraftManifest, ContentItem } from "../types";
import { LessonNoteDraftView } from "./LessonNoteDraftView";

/** A content item, drawn the way its type is read. */
export function ContentView({ item }: { item: ContentItem }) {
  switch (item.type) {
    case "revision-pack":
      return <PackManifestPreview manifest={item.content as unknown as PackManifest} />;
    case "class-test":
      return (
        <DiagnosticItemList items={(item.content as unknown as DiagnosticPayload).items} />
      );
    case "lesson-note-draft":
      return (
        <LessonNoteDraftView manifest={item.content as unknown as LessonNoteDraftManifest} />
      );
  }
}
