/** The waiting messages without the first one that says `said`: it has started. */
export function withoutFirst(waiting: string[], said: string): string[] {
  const at = waiting.indexOf(said);
  return at < 0 ? waiting : waiting.filter((_, index) => index !== at);
}

/** The waiting messages without the last one that says `text`: it was refused or taken back. */
export function withoutLast(waiting: string[], text: string): string[] {
  const at = waiting.lastIndexOf(text);
  return waiting.filter((_, index) => index !== at);
}
