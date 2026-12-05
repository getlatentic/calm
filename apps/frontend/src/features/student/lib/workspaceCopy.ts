export type WorkspaceHeading = { lede: string; title: string };

const RETURNING_HEADING: WorkspaceHeading = {
  title: "Your lessons",
  lede: "Take each lesson's test, then read the revision note made for you.",
};

/** The heading: a welcome until the learner has taken a test, then their lessons. */
export function workspaceHeading(firstVisit: boolean, name: null | string, className: null | string): WorkspaceHeading {
  if (!firstVisit) {
    return RETURNING_HEADING;
  }
  const classLine = className ? `You're in ${className}. ` : "";
  return {
    title: name ? `Welcome, ${name}` : "Welcome",
    lede: `${classLine}After each lesson you take a short test, then get a revision note made for you.`,
  };
}

/** Earlier tests are catching up, not what to do now, so they are not counted. */
export function toDoCount(hasNow: boolean, noteCount: number): number {
  return (hasNow ? 1 : 0) + noteCount;
}

export function toDoTabLabel(count: number): string {
  return count > 0 ? `To do (${count})` : "To do";
}
