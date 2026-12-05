import type { AnySessionEvent } from "./events";
import type { EventStore } from "./recorder";

export class MemoryStore implements EventStore {
  readonly stored = new Map<string, AnySessionEvent[]>();

  append(sessionId: string, event: AnySessionEvent): void {
    const list = this.stored.get(sessionId) ?? [];
    list.push(event);
    this.stored.set(sessionId, list);
  }
}
