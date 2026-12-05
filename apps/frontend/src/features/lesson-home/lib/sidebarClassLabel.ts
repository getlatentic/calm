import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";

/** The way back to the class, named: its class and subject; the whole class label when neither is set; "Lessons" with no class open. */
export function sidebarClassLabel(workspace: null | TeachingWorkspace | undefined): string {
  if (!workspace) {
    return "Lessons";
  }
  const classAndSubject = [workspace.class_name, workspace.subject_name].filter(Boolean).join(" · ");
  return classAndSubject || formatClassLabel(workspace);
}
