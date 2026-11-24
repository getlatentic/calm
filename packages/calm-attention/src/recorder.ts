import { EVENT_KINDS, type AnySessionEvent, type EventKind, type EventPayloads, type ProbeOrigin, type SessionEvent } from "./events";

/** Where events are kept. The browser keeps them in extension storage; tests keep them in memory. */
export interface EventStore {
  append(sessionId: string, event: AnySessionEvent): void;
}

export interface RecordOptions {
  sectionId?: string | undefined;
  origin?: ProbeOrigin | undefined;
}

export interface SessionExport {
  format: "calm-srl-session";
  version: 1;
  /** A random id made for this session. It names no learner and no device. */
  sessionId: string;
  thresholdVersion: string;
  events: AnySessionEvent[];
}

/**
 * Records every event of one session. Times are milliseconds since the session began, so an
 * export carries no date or clock time, and no video, audio or gaze coordinates are ever recorded.
 */
export class Recorder {
  private readonly log: AnySessionEvent[] = [];
  private readonly startedAtMs: number;

  constructor(
    readonly sessionId: string,
    private readonly objectiveId: string,
    private readonly now: () => number,
    private readonly newId: () => string,
    private readonly store: EventStore,
  ) {
    this.startedAtMs = now();
  }

  get events(): readonly AnySessionEvent[] {
    return this.log;
  }

  elapsedMs(): number {
    return this.now() - this.startedAtMs;
  }

  record<K extends EventKind>(kind: K, payload: EventPayloads[K], options: RecordOptions = {}): SessionEvent<K> {
    const event: SessionEvent<K> = {
      eventId: this.newId(),
      sessionId: this.sessionId,
      tsMs: this.elapsedMs(),
      objectiveId: this.objectiveId,
      kind,
      payload,
      ...(options.sectionId !== undefined ? { sectionId: options.sectionId } : {}),
      ...(options.origin !== undefined ? { origin: options.origin } : {}),
    };
    this.log.push(event as unknown as AnySessionEvent);
    this.store.append(this.sessionId, event as unknown as AnySessionEvent);
    return event;
  }

  /** Free text a learner typed leaves only when they choose to include it. */
  export(thresholdVersion: string, includeText: boolean): SessionExport {
    const events = this.log.map((event) => {
      if (includeText || event.kind !== "reflection") return event;
      return { ...event, payload: { ...event.payload, text: null } } as AnySessionEvent;
    });
    return { format: "calm-srl-session", version: 1, sessionId: this.sessionId, thresholdVersion, events };
  }
}

export class MemoryStore implements EventStore {
  readonly stored = new Map<string, AnySessionEvent[]>();
  append(sessionId: string, event: AnySessionEvent): void {
    const list = this.stored.get(sessionId) ?? [];
    list.push(event);
    this.stored.set(sessionId, list);
  }
}

export { EVENT_KINDS };
