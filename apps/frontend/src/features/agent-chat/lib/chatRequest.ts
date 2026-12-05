/**
 * What the teacher asked for in a lesson's chat, kept for the tab so a reload of the chat still shows her
 * words. `start` asks the chat to start the draft; it is taken once, so a reload never starts
 * another (the server also follows one draft per lesson).
 */
import { chatStoreKey } from "./chatPaths";

export type ChatRequest = { start: boolean; text: string };

function store(): null | Storage {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function rememberAsk(lessonId: string, text: string, type?: string): void {
  try {
    store()?.setItem(chatStoreKey(lessonId, type), JSON.stringify({ text, start: true } satisfies ChatRequest));
  } catch {
    // Without storage the chat still opens; it says what it plans instead of her words.
  }
}

export function readAsk(lessonId: string, type?: string): ChatRequest | null {
  try {
    const raw = store()?.getItem(chatStoreKey(lessonId, type));
    const found = raw ? (JSON.parse(raw) as Partial<ChatRequest>) : null;
    return found && typeof found.text === "string" ? { text: found.text, start: found.start === true } : null;
  } catch {
    return null;
  }
}

/** The draft has been asked for: keep her words, drop the request to start. */
export function markStarted(lessonId: string, type?: string): void {
  const found = readAsk(lessonId, type);
  if (!found) {
    return;
  }
  try {
    store()?.setItem(chatStoreKey(lessonId, type), JSON.stringify({ ...found, start: false }));
  } catch {
    // A reload may then ask again; the server follows the draft already running.
  }
}
