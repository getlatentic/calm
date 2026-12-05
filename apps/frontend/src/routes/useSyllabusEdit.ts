import { useState } from "react";

type EditDay = { id: string; subtopic_title: string | null; period_number: number };

export type EditState =
  | { type: "IDLE" }
  | { type: "WEEK"; weekId: string; currentTopic: string }
  | { type: "ADD_DAY"; weekId: string }
  | { type: "EDIT_DAY"; day: EditDay };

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
