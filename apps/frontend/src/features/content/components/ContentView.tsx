import { DiagnosticItemList } from "@/features/diagnostic-review/components/DiagnosticItemList";
import { DiagnosticPayload } from "@/features/diagnostic-review/types";
import { PackManifestPreview } from "@/features/pack-review/components/PackManifestPreview";
import { PackManifest } from "@/features/pack-review/types";
import {
  SessionPlanData,
  SessionPlanView,
} from "@/features/lesson-plan/components/SessionPlanView";

import { ContentItem, LessonNoteManifest } from "../types";
import { LessonNoteView } from "./LessonNoteView";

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
  }
}
