import { type AnySessionEvent, type EventStore, type LearnerProfile, parseProfile } from "@calm/attention";

const PROFILE_PREFIX = "calm:attention:profile:";
const SESSION_PREFIX = "calm:attention:session:";
const INDEX_KEY = "calm:attention:sessions";
const MAX_SESSIONS = 3;
const FLUSH_MS = 1_000;

/** The slice of Storage this uses, so a test can supply its own. */
export type KeyValueStore = Pick<Storage, "getItem" | "removeItem" | "setItem">;

function read(store: KeyValueStore, key: string): unknown {
  try {
    const raw = store.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function write(store: KeyValueStore, key: string, value: unknown): void {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be full or blocked; the agent works without remembering.
  }
}

function readIndex(store: KeyValueStore): string[] {
  const kept = read(store, INDEX_KEY);
  return Array.isArray(kept) ? kept.map(String) : [];
}

/** What has been learned about one learner, kept on this device. An empty profile when there is none. */
export function loadProfile(learnerKey: string, store: KeyValueStore = localStorage): LearnerProfile {
  return parseProfile(read(store, `${PROFILE_PREFIX}${learnerKey}`));
}

/** Keeps a learner's profile on this device. It is never sent anywhere. */
export function saveProfile(learnerKey: string, profile: LearnerProfile, store: KeyValueStore = localStorage): void {
  write(store, `${PROFILE_PREFIX}${learnerKey}`, profile);
}

/** Erases what the agent learned about this learner and every session it kept for them. */
export function forgetLearner(learnerKey: string, store: KeyValueStore = localStorage): void {
  store.removeItem(`${PROFILE_PREFIX}${learnerKey}`);
  readIndex(store).forEach((id) => store.removeItem(`${SESSION_PREFIX}${id}`));
  store.removeItem(INDEX_KEY);
}

/**
 * Keeps the events of the most recent sessions on this device, so a learner can download one after
 * the fact. Older sessions are dropped, and nothing leaves the device.
 */
export class LocalEventStore implements EventStore {
  private readonly buffers = new Map<string, AnySessionEvent[]>();
  private timer: null | ReturnType<typeof setTimeout> = null;

  constructor(private readonly store: KeyValueStore = localStorage) {}

  /** Adds an event; it is written out shortly after. */
  append(sessionId: string, event: AnySessionEvent): void {
    const buffer = this.buffers.get(sessionId) ?? [];
    buffer.push(event);
    this.buffers.set(sessionId, buffer);
    this.timer ??= setTimeout(() => this.flush(), FLUSH_MS);
  }

  /** Writes what is buffered and forgets the oldest sessions beyond the limit. */
  flush(): void {
    this.timer = null;
    const index = readIndex(this.store).filter((id) => !this.buffers.has(id));
    this.buffers.forEach((events, id) => {
      write(this.store, `${SESSION_PREFIX}${id}`, events);
      index.push(id);
    });
    index
      .splice(0, Math.max(0, index.length - MAX_SESSIONS))
      .forEach((dropped) => this.store.removeItem(`${SESSION_PREFIX}${dropped}`));
    write(this.store, INDEX_KEY, index);
  }
}
