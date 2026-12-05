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
        title="Syllabus Management"
        lede="Manage your course curriculum, weeks, and lesson sessions."
      />

      <SyllabusMain>
        <CurriculumPanel title={title} term={currentWorkspace?.term}>
          <SyllabusBrowser {...browser} />
        </CurriculumPanel>
      </SyllabusMain>

      <EditWeekModal isOpen={week.isOpen} onClose={edit.close} weekId={week.weekId} currentTopic={week.currentTopic} />

      <EditDayModal isOpen={day.isOpen} onClose={edit.close} mode={day.mode} weekId={day.weekId} day={day.day} />
    </SyllabusLayout>
  );
}
