import { DiagnosticItemList } from "@/features/diagnostic-review/components/DiagnosticItemList";
import { DiagnosticPayload } from "@/features/diagnostic-review/types";
import { PackManifestPreview } from "@/features/pack-review/components/PackManifestPreview";
import { PackManifest } from "@/features/pack-review/types";
import {
  SessionPlanData,
  SessionPlanView,
} from "@/features/lesson-plan/components/SessionPlanView";

import { useSpec } from "../hooks/useContent";
import { ContentItem, EngineManifest, LessonNoteManifest } from "../types";
import { EngineContentView } from "./EngineContentView";
import { LessonNoteView } from "./LessonNoteView";

/** Engine-built content, drawn from the part schema of the spec revision it was built with. */
function EngineContent({ item }: { item: ContentItem }) {
  const spec = useSpec(item.type, item.provenance.specification?.revision);
  return (
    <EngineContentView
      manifest={item.content as unknown as EngineManifest}
      parts={spec.data?.parts ?? null}
    />
  );
}

/** A content item, drawn the way its type is read. */
export function ContentView({ item }: { item: ContentItem }) {
  switch (item.type) {
    case "revision-note":
      return <PackManifestPreview manifest={item.content as unknown as PackManifest} />;
    case "class-test":
      return (
        <DiagnosticItemList
          items={(item.content as unknown as DiagnosticPayload).items}
          planVersionId={item.plan_version_id}
        />
      );
    case "lesson-plan":
      return <SessionPlanView sessionPlan={item.content as unknown as SessionPlanData} />;
    case "lesson-note":
      return (
        <LessonNoteView manifest={item.content as unknown as LessonNoteManifest} />
      );
    default:
      return <EngineContent item={item} />;
  }
}
