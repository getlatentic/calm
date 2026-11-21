/**
 * What the teacher asked for a lesson, kept for the tab so a reload of the chat still shows her
 * words. `start` asks the chat to start the draft; it is taken once, so a reload never starts
 * another (the server also follows one draft per lesson).
 */
export type ChatRequest = { text: string; start: boolean };

const key = (lessonId: string) => `calm.chat.${lessonId}`;

function store(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function rememberAsk(lessonId: string, text: string): void {
  try {
    store()?.setItem(key(lessonId), JSON.stringify({ text, start: true } satisfies ChatRequest));
  } catch {
    // Without storage the chat still opens; it says what it plans instead of her words.
  }
}

export function readAsk(lessonId: string): ChatRequest | null {
  try {
    const raw = store()?.getItem(key(lessonId));
    const found = raw ? (JSON.parse(raw) as Partial<ChatRequest>) : null;
    return found && typeof found.text === "string" ? { text: found.text, start: found.start === true } : null;
  } catch {
    return null;
  }
}

/** The draft has been asked for: keep her words, drop the request to start. */
export function markStarted(lessonId: string): void {
  const found = readAsk(lessonId);
  if (!found) return;
  try {
    store()?.setItem(key(lessonId), JSON.stringify({ ...found, start: false }));
  } catch {
    // A reload may then ask again; the server follows the draft already running.
  }
}
