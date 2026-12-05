/** "Section 2 of 5": where the reader is in the note. */
export const sectionProgressText = (index: number, total: number): string => `Section ${index + 1} of ${total}`;

/** The caller's note on a section's band, or nothing when it renders none or the section has no band. */
export function bandInsightFor<Note>(
  render: ((band: string) => Note) | undefined,
  band: null | string | undefined,
): Note | undefined {
  return render && band ? render(band) : undefined;
}
