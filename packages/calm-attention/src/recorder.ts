import { type AnySessionEvent, EVENT_KINDS, type EventKind, type EventPayloads, type ProbeOrigin, type SessionEvent } from "./events";

/** Where events are kept. The browser keeps them in extension storage; tests keep them in memory. */
export type EventStore = {
  append(sessionId: string, event: AnySessionEvent): void;
}

export type RecordOptions = {
  origin?: ProbeOrigin;
  sectionId?: string;
}

export type RecorderDeps = {
  newId: () => string;
  now: () => number;
  objectiveId: string;
  sessionId: string;
  store: EventStore;
}

export type SessionExport = {
  events: AnySessionEvent[];
  format: "calm-srl-session";
  /** A random id made for this session. It names no learner and no device. */
  sessionId: string;
  thresholdVersion: string;
  version: 1;
}

/**
 * Records every event of one session. Times are milliseconds since the session began, so an
 * export carries no date or clock time, and no video, audio or gaze coordinates are ever recorded.
 */
export class Recorder {
  readonly sessionId: string;
  get events(): readonly AnySessionEvent[] {
    return this.log;
  }
  private readonly log: AnySessionEvent[] = [];

  private readonly startedAtMs: number;

  constructor(private readonly deps: RecorderDeps) {
    this.sessionId = deps.sessionId;
    this.startedAtMs = deps.now();
  }

  elapsedMs(): number {
    return this.deps.now() - this.startedAtMs;
  }

  /** Free text a learner typed leaves only when they choose to include it. */
  export(thresholdVersion: string, includeText: boolean): SessionExport {
    const events = this.log.map((event) => {
      if (includeText || event.kind !== "reflection") return event;
      return { ...event, payload: { ...event.payload, text: null } };
    });
    return { format: "calm-srl-session", version: 1, sessionId: this.sessionId, thresholdVersion, events };
  }

  record<K extends EventKind>(kind: K, payload: EventPayloads[K], options: RecordOptions = {}): SessionEvent<K> {
    const event: SessionEvent<K> = {
      eventId: this.deps.newId(),
      sessionId: this.sessionId,
      tsMs: this.elapsedMs(),
      objectiveId: this.deps.objectiveId,
      kind,
      payload,
      ...(options.sectionId === undefined ? {} : { sectionId: options.sectionId }),
      ...(options.origin === undefined ? {} : { origin: options.origin }),
    };
    this.log.push(event as unknown as AnySessionEvent);
    this.deps.store.append(this.sessionId, event as unknown as AnySessionEvent);
    return event;
  }
}

export { EVENT_KINDS };
