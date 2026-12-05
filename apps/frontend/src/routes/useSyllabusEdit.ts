import { useState } from "react";

type EditDay = { id: string; period_number: number; subtopic_title: null | string; };

export type EditState =
  | { currentTopic: string; type: "WEEK"; weekId: string; }
  | { day: EditDay; type: "EDIT_DAY"; }
  | { type: "ADD_DAY"; weekId: string }
  | { type: "IDLE" };

/** Which week or day the teacher is editing, if any. */
export function useSyllabusEdit() {
  const [editState, setEditState] = useState<EditState>({ type: "IDLE" });
  return {
    editState,
    editWeek: (weekId: string, currentTopic: string) => setEditState({ type: "WEEK", weekId, currentTopic }),
    addDay: (weekId: string) => setEditState({ type: "ADD_DAY", weekId }),
    editDay: (day: EditDay) => setEditState({ type: "EDIT_DAY", day }),
    close: () => setEditState({ type: "IDLE" }),
  };
}
