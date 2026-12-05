import type { PackArtefact } from "../types";

export type LessonPreviewView = { kind: "loading" } | { kind: "notFound" } | { kind: "ready"; pack: PackArtefact };

export function resolveLessonPreviewView(input: {
  isError: boolean;
  isLoading: boolean;
  pack: PackArtefact | undefined;
}): LessonPreviewView {
  if (input.isLoading) {
    return { kind: "loading" };
  }
  if (input.isError || !input.pack) {
    return { kind: "notFound" };
  }
  return { kind: "ready", pack: input.pack };
}
