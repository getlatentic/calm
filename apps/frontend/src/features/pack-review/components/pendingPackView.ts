import type { PackArtefact } from "../types";

export type PackListKind = "approved" | "waiting";

export type PendingPackView =
  | { kind: "loading" }
  | { kind: "nothingApproved" }
  | { kind: "nothingWaiting" }
  | { kind: "packs"; packs: PackArtefact[] };

export function resolvePendingPackView(
  packs: PackArtefact[],
  isLoading: boolean,
  listKind: PackListKind,
): PendingPackView {
  if (isLoading) {
    return { kind: "loading" };
  }
  if (packs.length > 0) {
    return { kind: "packs", packs };
  }
  return listKind === "approved" ? { kind: "nothingApproved" } : { kind: "nothingWaiting" };
}
