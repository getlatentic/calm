import type { MaterialVersions } from "../api/versions";

import { type VersionRow, versionRows } from "./versionRows";

/** What the version list shows: a wait, a failure to read, or the versions. */
export type VersionListView = { kind: "failed" } | { kind: "loading" } | { kind: "rows"; rows: VersionRow[] };

export function versionListViewOf(isLoading: boolean, data: MaterialVersions | undefined): VersionListView {
  if (isLoading) {
    return { kind: "loading" };
  }
  if (!data) {
    return { kind: "failed" };
  }
  return { kind: "rows", rows: versionRows(data) };
}
