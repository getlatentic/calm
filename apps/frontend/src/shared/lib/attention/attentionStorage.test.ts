import { type AnySessionEvent, LearnerModel } from "@calm/attention";
import { describe, expect, it } from "vitest";

import { forgetLearner, type KeyValueStore, loadProfile, LocalEventStore, saveProfile } from "./attentionStorage";

function memory(): KeyValueStore & { keys(): string[] } {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
    keys: () => [...data.keys()],
  };
}

const event = (n: number) =>
  ({
    eventId: `e${n}`,
    sessionId: "s",
    tsMs: n,
    objectiveId: "o",
    kind: "self_caught_drift",
    payload: {},
  }) as unknown as AnySessionEvent;

describe("profile storage", () => {
  it("starts empty, round-trips, and keeps each learner's profile apart", () => {
    const store = memory();
    expect(loadProfile("ada", store).sessions).toBe(0);
    const learner = new LearnerModel();
    learner.endSession(120_000);
    saveProfile("ada", learner.profile, store);
    expect(loadProfile("ada", store).driftOnsetsMs).toEqual([120_000]);
    expect(loadProfile("bo", store).driftOnsetsMs).toEqual([]);
  });

  it("falls back to an empty profile for damaged storage", () => {
    const store = memory();
    store.setItem("calm:attention:profile:ada", "{not json");
    expect(loadProfile("ada", store).sessions).toBe(0);
  });

  it("forgetting a learner removes their profile and the sessions kept", () => {
    const store = memory();
    saveProfile("ada", new LearnerModel().profile, store);
    const events = new LocalEventStore(store);
    events.append("s1", event(1));
    events.flush();
    forgetLearner("ada", store);
    expect(store.keys()).toEqual([]);
  });
});

describe("session storage", () => {
  it("writes buffered events and keeps only the most recent sessions", () => {
    const store = memory();
    const events = new LocalEventStore(store);
    ["a", "b", "c", "d"].forEach((id) => {
      events.append(id, event(1));
      events.flush();
    });
    expect(
      store
        .keys()
        .filter((k) => k.startsWith("calm:attention:session:"))
        .sort((a, b) => a.localeCompare(b)),
    ).toEqual(["calm:attention:session:b", "calm:attention:session:c", "calm:attention:session:d"]);
  });

  it("keeps rewriting one session as it grows without duplicating it in the index", () => {
    const store = memory();
    const events = new LocalEventStore(store);
    events.append("a", event(1));
    events.flush();
    events.append("a", event(2));
    events.flush();
    expect(JSON.parse(store.getItem("calm:attention:sessions") ?? "null")).toEqual(["a"]);
    expect(JSON.parse(store.getItem("calm:attention:session:a") ?? "null")).toHaveLength(2);
  });
});
