/** The space above the first rendered row and below the last, so the rows in view sit where they belong in the full list. */
export function virtualPadding(items: readonly { end: number; start: number; }[], totalSize: number) {
  const last = items[items.length - 1];
  return { top: items[0]?.start ?? 0, bottom: last ? totalSize - last.end : 0 };
}
