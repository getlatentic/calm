import type { WorkspaceClass } from "@/features/workspaces/api";

import type { Curriculum } from "./api";

/** What the setup page shows: why it cannot yet, or the form. */
export type SetupView =
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "needsOwner" }
  | { kind: "noCurriculum" }
  | { kind: "form"; workspaceId: string; curricula: Curriculum[]; classes: WorkspaceClass[] };

export function resolveSetupView(input: {
  failed: boolean;
  workspacesLoaded: boolean;
  curricula: Curriculum[] | undefined;
  /** The workspace the person owns, when they own one. */
  ownedId: string | null;
  teaching: { classes: WorkspaceClass[] } | undefined;
}): SetupView {
  if (input.failed) return { kind: "failed" };
  if (!input.workspacesLoaded || !input.curricula) return { kind: "loading" };
  if (input.ownedId !== null && !input.teaching) return { kind: "loading" };
  if (input.ownedId === null) return { kind: "needsOwner" };
  if (input.curricula.length === 0) return { kind: "noCurriculum" };
  return { kind: "form", workspaceId: input.ownedId, curricula: input.curricula, classes: input.teaching?.classes ?? [] };
}
