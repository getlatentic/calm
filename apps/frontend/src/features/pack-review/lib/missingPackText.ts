/** The heading over the students who have no pack yet. */
export function awaitingPackTitle(count: number): string {
  const noun = count === 1 ? "student" : "students";
  return `${count} ${noun} awaiting a pack`;
}

/** What the failed badge says, with the failure's category when it has one. */
export function failedBadgeText(category: null | string | undefined): string {
  return category ? `Failed (${category})` : "Failed";
}
