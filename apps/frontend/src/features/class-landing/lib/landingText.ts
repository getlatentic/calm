import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";

/** The class and subject, as "JSS1 · Mathematics"; the workspace's own label when it has neither. */
export const landingHeading = (workspace: TeachingWorkspace): string =>
  [workspace.class_name, workspace.subject_name].filter(Boolean).join(" · ") || formatClassLabel(workspace);

/** Where the term stands: "Week 2 of 12" in term, else the term and how many weeks it has. */
export function landingSubtitle(
  workspace: TeachingWorkspace,
  currentWeekNumber: null | number | undefined,
  weekCount: number,
): string {
  if (currentWeekNumber) {
    return `Week ${currentWeekNumber} of ${weekCount}`;
  }
  return [workspace.term, weekCount > 0 ? `${weekCount} weeks` : null].filter(Boolean).join(" · ");
}
