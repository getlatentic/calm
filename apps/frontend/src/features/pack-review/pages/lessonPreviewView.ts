import type { PackArtefact } from "../types";

export type LessonPreviewView =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "ready"; pack: PackArtefact };

export function resolveLessonPreviewView(input: {
  pack: PackArtefact | undefined;
  isLoading: boolean;
  isError: boolean;
}): LessonPreviewView {
  if (input.isLoading) return { kind: "loading" };
  if (input.isError || !input.pack) return { kind: "notFound" };
  return { kind: "ready", pack: input.pack };
}
