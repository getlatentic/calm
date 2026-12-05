import { formatTeachingWorkspaceLabel } from "@/features/teaching-workspace/lib/labels";

import type { EditState } from "./useSyllabusEdit";

type Workspace = Parameters<typeof formatTeachingWorkspaceLabel>[0];

export const curriculumTitle = (workspace: null | undefined | Workspace) =>
  workspace ? `Curriculum: ${formatTeachingWorkspaceLabel(workspace)}` : "Course Curriculum";

export function weekDialogProps(editState: EditState) {
  const editing = editState.type === "WEEK";
  return {
    isOpen: editing,
    weekId: editing ? editState.weekId : "",
    currentTopic: editing ? editState.currentTopic : "",
  };
}

export function dayDialogProps(editState: EditState) {
  const adding = editState.type === "ADD_DAY";
  const editing = editState.type === "EDIT_DAY";
  return {
    isOpen: adding || editing,
    mode: adding ? ("ADD" as const) : ("EDIT" as const),
    weekId: adding ? editState.weekId : undefined,
    day: editing ? editState.day : undefined,
  };
}
