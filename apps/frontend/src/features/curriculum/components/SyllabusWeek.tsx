import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { useConfirmation } from "@/shared/hooks/useConfirmation";
import type { LessonPeriod, SchemeOfWork } from "../hooks/useSchemeOfWork";
import type { SyllabusView } from "../hooks/useSyllabus";
import type { EditableDay } from "../lib/daySubmission";
import { rowState, sessionPick, type SessionPick } from "../lib/syllabusView";
import { SessionRow } from "./SessionRow";
import { AddSessionButton, WeekCard } from "./WeekCard";

type Weeks = Extract<SyllabusView, { kind: "weeks" }>;

/** What the syllabus can do while a teacher edits it. Each action is present only when the page offers it. */
export type SyllabusEditing = {
  isEditable: boolean;
  onEditWeek?: (weekId: string, title: string) => void;
  onAddDay?: (weekId: string, weekNumber: number) => void;
  onEditDay?: (day: EditableDay) => void;
  onDeleteDay?: (dayId: string) => void;
};

/** What a week's rows need from the page: which lesson is selected, what opening one does, and the editing buttons. */
export type SyllabusInteraction = {
  selectedSessionId?: string;
  onSessionSelect: (session: SessionPick) => void;
  editing: SyllabusEditing;
};

const DELETE_QUESTION = "Are you sure you want to delete this session?";

function SyllabusSession({
  syllabus,
  week,
  day,
  interaction,
}: {
  syllabus: Weeks;
  week: SchemeOfWork;
  day: LessonPeriod;
  interaction: SyllabusInteraction;
}) {
  const { selectedSessionId, onSessionSelect, editing } = interaction;
  const { isEditable, onEditDay, onDeleteDay } = editing;
  const planId = syllabus.planOf(day.id);
  const state = rowState({ isSelected: day.id === selectedSessionId, hasPlan: planId !== undefined, isEditable });

  const editDay = onEditDay
    ? () => onEditDay({ id: day.id, subtopic_title: day.subtopic_title, period_number: day.period_number })
    : undefined;
  const openToEdit = onEditDay
    ? () => onEditDay({ id: day.id, subtopic_title: day.subtopic_title || "", period_number: day.period_number })
    : undefined;
  const select = () => onSessionSelect(sessionPick(syllabus.term, week, day, planId));
  const deletion = useConfirmation<string>((dayId) => onDeleteDay?.(dayId));
  const question = deletion.item === null ? null : DELETE_QUESTION;
  const deleteDay = onDeleteDay ? () => deletion.ask(day.id) : undefined;

  const onOpen = isEditable && openToEdit ? openToEdit : select;
  const onEdit = isEditable ? editDay : undefined;
  const onDelete = isEditable ? deleteDay : undefined;
  return (
    <>
      <SessionRow day={day} state={state} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />
      <ConfirmDialog
        question={question}
        onConfirm={deletion.confirm}
        onDismiss={deletion.dismiss}
        keepLabel="Keep it"
        confirmLabel="Delete it"
      />
    </>
  );
}

/** One week of the syllabus and its lessons, with the buttons to edit it when the page is editable. */
export function SyllabusWeek({
  syllabus,
  week,
  interaction,
}: {
  syllabus: Weeks;
  week: SchemeOfWork;
  interaction: SyllabusInteraction;
}) {
  const { selectedSessionId, editing } = interaction;
  const { isEditable, onEditWeek, onAddDay } = editing;
  const isHighlighted = week.lesson_periods.some((day) => day.id === selectedSessionId);
  const toggle = () => syllabus.toggle(week.week_number);
  const editWeek = isEditable && onEditWeek ? () => onEditWeek(week.id, week.title || "") : undefined;
  const addDay = isEditable && onAddDay ? () => onAddDay(week.id, week.week_number) : undefined;
  return (
    <WeekCard
      week={week}
      isOpen={syllabus.isOpen(week.week_number)}
      isHighlighted={isHighlighted}
      onToggle={toggle}
      onEdit={editWeek}
    >
      <ul className="space-y-1">
        {week.lesson_periods.map((day) => (
          <SyllabusSession key={day.id} syllabus={syllabus} week={week} day={day} interaction={interaction} />
        ))}
      </ul>
      {addDay && <AddSessionButton weekNumber={week.week_number} onAdd={addDay} />}
    </WeekCard>
  );
}
