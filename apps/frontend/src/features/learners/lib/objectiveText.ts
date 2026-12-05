const OPENING = /^(?:students|learners|pupils)\s+(?:will|should)\s+be\s+able\s+to\s+/i;

/** An objective as a teacher scans it: without the "Students will be able to" every one opens with. */
export function objectiveShort(text: string): string {
  const rest = text.trim().replace(OPENING, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}
