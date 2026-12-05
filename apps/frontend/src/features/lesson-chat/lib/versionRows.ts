import type { MaterialVersions } from "../api/versions";

type VersionState = "approved" | "draft" | "earlier";

/** One version of a material as the pane lists it. */
export type VersionRow = {
  chatId: null | string;
  createdAt: null | string;
  /** Where it came from, such as `From v2`. */
  from: null | string;
  /** What it does not include, such as `Leaves out v3`. */
  leavesOut: null | string;
  number: number;
  state: VersionState;
  summary: null | string;
};

function leavesOutLine(leftOut: readonly number[]): null | string {
  if (leftOut.length === 0) {
    return null;
  }
  const versionNames = leftOut.map((n) => `v${n}`).join(", ");
  return `Leaves out ${versionNames}`;
}

function versionState(number: number, approved: null | number, newest: number): VersionState {
  if (number === approved) {
    return "approved";
  }
  const isAfterApproved = approved !== null && number > approved;
  const isNewestUnapproved = approved === null && number === newest;
  return isAfterApproved || isNewestUnapproved ? "draft" : "earlier";
}

/**
 * The versions newest first. The approved version is the one learners see; a version after it, or
 * the newest while none is approved, is a draft waiting to be read; the rest are earlier.
 */
export function versionRows({ approved, versions }: MaterialVersions): VersionRow[] {
  const newest = Math.max(0, ...versions.map((v) => v.number));
  const stateOf = (number: number): VersionState => versionState(number, approved, newest);
  return [...versions]
    .sort((a, b) => b.number - a.number)
    .map((v) => ({
      number: v.number,
      state: stateOf(v.number),
      from: v.based_on ? `From v${v.based_on}` : null,
      leavesOut: leavesOutLine(v.left_out),
      summary: v.summary,
      chatId: v.chat_id,
      createdAt: v.created_at,
    }));
}
