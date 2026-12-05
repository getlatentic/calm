import type { SessionState } from "@calm/attention";

/** The refocus button shows while focus support is running and no check-in is on screen. */
export function canRefocus(state: SessionState): boolean {
  return state.phase === "active" && state.overlay === null;
}

export function askPlaceholder(sectionTitle: null | string | undefined): string {
  return sectionTitle ? `Ask about “${sectionTitle}”` : "Ask about this lesson";
}

/** "Check-in 2": the heading by how it began, numbered after the finished ones and the open one. */
export function checkinHeading(startLabel: string, finished: number, hasOpen: boolean): string {
  return `${startLabel} ${finished + (hasOpen ? 1 : 0)}`;
}
