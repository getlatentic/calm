import type { MaterialVersions } from "../api/versions";

import { versionRows } from "./versionRows";

/** Where the open version stands: whether learners see it, whether it can be approved, and how many versions there are. */
export function openVersionState(
  versions: MaterialVersions | undefined,
  version: number,
  newestVersion: number,
): { canApprove: boolean; count: number; isApproved: boolean; } {
  const row = versions ? versionRows(versions).find((r) => r.number === version) : undefined;
  const isApproved = row?.state === "approved";
  return {
    isApproved,
    canApprove: row !== undefined && !isApproved,
    count: versions?.versions.length ?? newestVersion,
  };
}
