/** What the banner says the agent changed: how many steps, or just that something did. */
export function changeSummary(steps: number): string {
  if (steps === 0) {
    return "changed";
  }
  const noun = steps === 1 ? "step" : "steps";
  return `${steps} ${noun} changed`;
}
