/** Read a plan file as a plan's content; anything that is not a JSON object is refused. */
export async function readPlanFile(file: File): Promise<Record<string, unknown>> {
  const parsed: unknown = JSON.parse(await file.text());
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("The file does not hold a lesson plan.");
  }
  return parsed as Record<string, unknown>;
}

/** A lesson id as a page's address spells it, without hyphens, so the two spellings compare equal. */
export const bareLessonId = (id: string | undefined): string => (id ?? "").replaceAll("-", "");
