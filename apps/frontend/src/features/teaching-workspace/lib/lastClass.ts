/**
 * The class a teacher last opened, kept in the browser so the app opens into it. It is kept per
 * person, so two teachers on one browser each get their own.
 */
const keyOf = (userId: string) => `teaching.lastWorkspace.${userId}`;

export function readLastWorkspace(userId: null | string): null | string {
  if (!userId) {
    return null;
  }
  try {
    return window.localStorage.getItem(keyOf(userId));
  } catch {
    return null;
  }
}

export function rememberWorkspace(userId: null | string, workspaceId: string): void {
  if (!userId) {
    return;
  }
  try {
    window.localStorage.setItem(keyOf(userId), workspaceId);
  } catch {
    // A browser that will not keep it just opens into the primary class next time.
  }
}
