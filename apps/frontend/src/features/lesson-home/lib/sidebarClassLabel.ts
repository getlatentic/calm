import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

/** The way back to the class, named: its class and subject; the whole class label when neither is set; "Lessons" with no class open. */
export function sidebarClassLabel(workspace: TeachingWorkspace | undefined | null): string {
  if (!workspace) return "Lessons";
  const classAndSubject = [workspace.class_name, workspace.subject_name].filter(Boolean).join(" · ");
  return classAndSubject || formatClassLabel(workspace);
}
