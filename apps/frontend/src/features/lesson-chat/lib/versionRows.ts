import type { MaterialVersions } from "../api/versions";

export type VersionState = "approved" | "draft" | "earlier";

/** One version of a material as the pane lists it. */
export type VersionRow = {
  number: number;
  state: VersionState;
  /** Where it came from, such as `From v2`. */
  from: string | null;
  /** What it does not include, such as `Leaves out v3`. */
  leavesOut: string | null;
  summary: string | null;
  chatId: string | null;
  createdAt: string | null;
};

/**
 * The versions newest first. The approved version is the one learners see; a version after it, or
 * the newest while none is approved, is a draft waiting to be read; the rest are earlier.
 */
export function versionRows({ approved, versions }: MaterialVersions): VersionRow[] {
  const newest = Math.max(0, ...versions.map((v) => v.number));
  const stateOf = (number: number): VersionState =>
    number === approved
      ? "approved"
      : (approved !== null && number > approved) || (approved === null && number === newest)
        ? "draft"
        : "earlier";
  return [...versions]
    .sort((a, b) => b.number - a.number)
    .map((v) => ({
      number: v.number,
      state: stateOf(v.number),
      from: v.based_on ? `From v${v.based_on}` : null,
      leavesOut: v.left_out.length ? `Leaves out ${v.left_out.map((n) => `v${n}`).join(", ")}` : null,
      summary: v.summary,
      chatId: v.chat_id,
      createdAt: v.created_at,
    }));
}
