/** Returns the list with the item at `index` swapped for `next`. */
export function replaceAt<T>(items: readonly T[], index: number, next: T): T[] {
  return items.map((current, at) => (at === index ? next : current));
}

/** Returns the list without the item at `index`. */
export function removeAt<T>(items: readonly T[], index: number): T[] {
  return items.filter((_, at) => at !== index);
}
