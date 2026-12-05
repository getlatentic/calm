import type { Activity } from "../components/editorTypes";

export type ActivityRow = {
  activity: Activity;
  /** Position in the step's whole activity list, which the editor reports edits by. */
  index: number;
  label: string;
};

/** The activities one party does, each with its place in the step's list and its field label. */
export function activityRowsOf(
  activities: readonly Activity[],
  who: Activity["who"],
  title: string,
): ActivityRow[] {
  return activities
    .map((activity, index) => ({ activity, index, label: `${title}, ${index + 1}` }))
    .filter(({ activity }) => activity.who === who);
}

/** The minutes a number field holds, or null when it is empty. */
export const minutesFromInput = (text: string): null | number =>
  text ? Number(text) : null;
