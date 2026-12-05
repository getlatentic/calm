/** How the class list is ordered; the server applies it. */
export type LearnerOrder = "attention" | "name";

export const ORDER_LABEL: Record<LearnerOrder, string> = {
  attention: "Needs attention first",
  name: "Name",
};
