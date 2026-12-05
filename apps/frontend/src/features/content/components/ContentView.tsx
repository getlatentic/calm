import { EngineContentView, EngineManifest, ExamQuestionsView, LessonNoteManifest, LessonNoteView, SlideDeckView } from "@calm/react";

import { ContentItem } from "@/features/content/types";
import { DiagnosticItemList } from "@/features/diagnostic-review/components/DiagnosticItemList";
import { DiagnosticPayload } from "@/features/diagnostic-review/types";
import {
  SessionPlanData,
  SessionPlanView,
} from "@/features/lesson-plan/components/SessionPlanView";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";
import { McpAppView } from "@/features/mcp-app/McpAppView";
import { PackManifestPreview } from "@/features/pack-review/components/PackManifestPreview";
import { PackManifest } from "@/features/pack-review/types";

import { useSpec } from "../hooks/useContent";

/**
 * Engine-built content, in the page the engine's MCP server draws it in. The app draws it from
 * the part schemas of the spec revision it was built with when the server has no page for it.
 */
function EngineContent({ item }: { item: ContentItem }) {
  const spec = useSpec(item.type, item.provenance.specification?.revision);
  const specification = spec.data ?? null;
  return (
    <McpAppView
      fallback={
        <EngineContentView
          manifest={item.content as unknown as EngineManifest}
          spec={specification}
        />
      }
      input={{ content_id: item.id }}
      revision={`${item.version}:${item.review_status}`}
      tool="show_content"
    />
  );
}

/** A lesson note beside its plan's steps, so it can be read as the teacher prepares it. */
function LessonNoteContent({ item }: { item: ContentItem }) {
  const plan = usePlanVersion(item.plan_version_id);
  return (
    <LessonNoteView
      paged
      manifest={item.content as unknown as LessonNoteManifest}
      steps={plan.data?.session_plan.steps}
    />
  );
}

/** A content item, drawn the way its type is read. */
export function ContentView({
  item,
  section,
  onSectionChange,
}: {
  item: ContentItem;
  onSectionChange?: (index: number) => void;
  section?: number;
}) {
  switch (item.type) {
    case "class-test":
      return (
        <DiagnosticItemList
          paged
          items={(item.content as unknown as DiagnosticPayload).items}
          planVersionId={item.plan_version_id}
        />
      );
    case "exam-questions":
      return <ExamQuestionsView manifest={item.content as unknown as EngineManifest} />;
    case "lesson-note":
      return <LessonNoteContent item={item} />;
    case "lesson-plan":
      return (
        <SessionPlanView
          sessionPlan={item.content as unknown as SessionPlanData}
        />
      );
    case "revision-note":
      return (
        <PackManifestPreview
          manifest={item.content as unknown as PackManifest}
          section={section}
          onSectionChange={onSectionChange}
        />
      );
    case "slide-deck":
      return (
        <SlideDeckView manifest={item.content as unknown as EngineManifest} />
      );
    default:
      return <EngineContent item={item} />;
  }
}
