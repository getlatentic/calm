/**
 * What she typed while the plan was being written, kept for the tab so a reload still shows it,
 * and sent into the plan's chat once the plan is there.
 */
const key = (lessonId: string) => `calm.chat.${lessonId}.held`;

function store(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readHeld(lessonId: string): string[] {
  try {
    const raw = store()?.getItem(key(lessonId));
    const found: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(found) ? found.filter((each): each is string => typeof each === "string") : [];
  } catch {
    return [];
  }
}

/** Keep one more message; returns every message held. */
export function holdMessage(lessonId: string, text: string): string[] {
  const held = [...readHeld(lessonId), text];
  try {
    store()?.setItem(key(lessonId), JSON.stringify(held));
  } catch {
    // Without storage the message is still held for this page.
  }
  return held;
}

export function clearHeld(lessonId: string): void {
  try {
    store()?.removeItem(key(lessonId));
  } catch {
    // Nothing was stored.
  }
}

/** The held messages as one message to the plan's chat, in the order she typed them. */
export function heldAsOne(held: string[]): string {
  return held.join("\n\n");
}
