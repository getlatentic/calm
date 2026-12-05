import type { ComponentProps } from "react";

import { SyllabusBrowser } from "@/features/curriculum/components/SyllabusBrowser";
import { EditDayModal, EditWeekModal } from "@/features/curriculum/components/SyllabusEditDialogs";
import { useSyllabusMutations } from "@/features/curriculum/hooks/useSyllabusMutations";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { CurriculumPanel, SyllabusHeader, SyllabusLayout, SyllabusMain } from "./SyllabusParts";
import { curriculumTitle, dayDialogProps, weekDialogProps } from "./syllabusView";
import { useSyllabusEdit } from "./useSyllabusEdit";

/** `/app/syllabus`: the route-layer page that composes the curriculum browser with its edit dialogs across features. */
export function TeacherSyllabusRoute() {
  const { currentWorkspace } = useTeachingWorkspace();
  const { deleteDay } = useSyllabusMutations();
  const edit = useSyllabusEdit();
  const week = weekDialogProps(edit.editState);
  const day = dayDialogProps(edit.editState);
  const title = curriculumTitle(currentWorkspace);

  const browser = {
    isEditable: true,
    onEditWeek: edit.editWeek,
    onAddDay: edit.addDay,
    onEditDay: edit.editDay,
    onDeleteDay: (dayId) => deleteDay.mutate(dayId),
    onSessionSelect: () => {},
  } satisfies ComponentProps<typeof SyllabusBrowser>;

  return (
    <SyllabusLayout>
      <SyllabusHeader
        lede="Manage your course curriculum, weeks, and lesson sessions."
        title="Syllabus Management"
      />

      <SyllabusMain>
        <CurriculumPanel term={currentWorkspace?.term} title={title}>
          <SyllabusBrowser {...browser} />
        </CurriculumPanel>
      </SyllabusMain>

      <EditWeekModal currentTopic={week.currentTopic} isOpen={week.isOpen} weekId={week.weekId} onClose={edit.close} />

      <EditDayModal day={day.day} isOpen={day.isOpen} mode={day.mode} weekId={day.weekId} onClose={edit.close} />
    </SyllabusLayout>
  );
}
