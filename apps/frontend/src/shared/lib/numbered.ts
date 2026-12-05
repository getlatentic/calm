/** Each item with its position counted from one, for lists that show "Step 1", "Q2". */
export function numbered<T>(items: readonly T[]): { item: T; number: number }[] {
  return items.map((item, index) => ({ item, number: index + 1 }));
}
