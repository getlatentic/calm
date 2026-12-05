/**
 * What she typed while the plan was being written, kept for the tab so a reload still shows it,
 * and sent into the plan's chat once the plan is there.
 */
import { chatStoreKey } from "./chatPaths";

const key = (lessonId: string, type?: string) => `${chatStoreKey(lessonId, type)}.held`;

function store(): null | Storage {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readHeld(lessonId: string, type?: string): string[] {
  try {
    const raw = store()?.getItem(key(lessonId, type));
    const found: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(found) ? found.filter((each): each is string => typeof each === "string") : [];
  } catch {
    return [];
  }
}

/** Keep one more message; returns every message held. */
export function holdMessage(lessonId: string, text: string, type?: string): string[] {
  const held = [...readHeld(lessonId, type), text];
  try {
    store()?.setItem(key(lessonId, type), JSON.stringify(held));
  } catch {
    // Without storage the message is still held for this page.
  }
  return held;
}

/** Take back one held message, by its place; returns those still held. */
export function dropHeld(lessonId: string, index: number, type?: string): string[] {
  const held = readHeld(lessonId, type).filter((_, at) => at !== index);
  try {
    if (held.length === 0) {
      store()?.removeItem(key(lessonId, type));
    } else {
      store()?.setItem(key(lessonId, type), JSON.stringify(held));
    }
  } catch {
    // The page still drops it.
  }
  return held;
}

export function clearHeld(lessonId: string, type?: string): void {
  try {
    store()?.removeItem(key(lessonId, type));
  } catch {
    // Nothing was stored.
  }
}

/** The held messages as one message to the plan's chat, in the order she typed them. */
export function heldAsOne(held: string[]): string {
  return held.join("\n\n");
}
