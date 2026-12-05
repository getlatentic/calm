import { planMenuActions, type PlanStanding } from "./planStanding";

type View<Change, Rect> = {
  editing: boolean;
  lastChange: Change | null;
  selection: unknown;
  selectionRect: null | Rect;
  standing: PlanStanding;
  withdrawing: boolean;
};

/** What a loaded plan's page shows, from where the plan stands and what the teacher is doing on it. */
export function loadedPlanView<Change, Rect>({
  standing,
  editing,
  withdrawing,
  lastChange,
  selection,
  selectionRect,
}: View<Change, Rect>) {
  const approved = standing === "approved";
  const open = standing === "open";
  return {
    approved,
    defaultTab: approved ? ("agent" as const) : ("needs" as const),
    canEdit: open && !editing,
    canEditSelection: open,
    banner: open && !editing ? lastChange : null,
    bubbleRect: selection && selectionRect && !editing ? selectionRect : null,
    showWithdraw: withdrawing && approved,
  };
}

type MenuHandlers = { rewrite: () => void; withdraw: () => void; };

/** The "···" menu of a plan, in the order its actions are offered. */
export function planMenuItems(
  standing: PlanStanding,
  hasLesson: boolean,
  { withdraw, rewrite }: MenuHandlers,
): { label: string; onSelect: () => void }[] {
  return planMenuActions(standing, hasLesson).map((action) =>
    action === "withdraw"
      ? { label: "Withdraw approval", onSelect: withdraw }
      : { label: "Write a new version", onSelect: rewrite },
  );
}
