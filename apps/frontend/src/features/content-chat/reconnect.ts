import type { ServerEvent } from "./sse";

/** How long to wait before following a chat again after the connection drops. */
const RETRY_MS = 2000;

const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    const stop = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", stop, { once: true });
  });

type Following = {
  /** Follows the chat's events from the one after `after`, until the connection ends or drops. */
  follow: (after: number, onEvent: (event: ServerEvent) => void) => Promise<void>;
  onEvent: (event: ServerEvent) => void;
  signal: AbortSignal;
};

/**
 * Follows a chat until `signal` aborts. A dropped or refused connection is followed again from the
 * last kept event, so nothing is missed or repeated.
 */
export function followWithReconnect({ follow, signal, onEvent }: Following): void {
  let last = 0;
  const seen = (event: ServerEvent) => {
    if (event.seq !== null) {
      last = Math.max(last, event.seq);
    }
    onEvent(event);
  };
  const attempt = async (): Promise<void> => {
    if (signal.aborted) {
      return;
    }
    try {
      await follow(last, seen);
    } catch {
      // The connection dropped or was refused: follow again from where it stopped.
    }
    await pause(RETRY_MS, signal);
    void attempt();
  };
  void attempt();
}
