import type { Material } from "./attachments";

/** What a material is at: a draft, approved, or approved with a newer version waiting. */
export function materialState({
  approvedVersion: approved,
  newestVersion: newest,
}: Pick<Material, "approvedVersion" | "newestVersion">): string {
  if (approved === null) {
    return `v${newest} · draft`;
  }
  if (newest > approved) {
    return `v${approved} approved · v${newest} waiting`;
  }
  return `v${approved} approved`;
}
