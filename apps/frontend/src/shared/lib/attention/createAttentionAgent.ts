import { AdaptiveDecider, freshSeed, LearnerModel, seeded, Session, type LessonManifest } from "@calm/attention";

import { loadProfile, LocalEventStore, saveProfile } from "./attentionStorage";

/** A session of the agent and what it keeps, ready to be driven by the page. */
export interface AttentionAgent {
  session: Session;
  learner: LearnerModel;
  events: LocalEventStore;
}

/**
 * Builds the agent for one reading of a note. It learns from this learner's own profile, which is
 * kept on this device under their key, and its events are kept there too.
 */
export function createAttentionAgent(manifest: LessonManifest, learnerKey: string): AttentionAgent {
  const learner = new LearnerModel(loadProfile(learnerKey), (profile) => saveProfile(learnerKey, profile));
  const events = new LocalEventStore();
  const session = new Session({
    manifest,
    sessionId: crypto.randomUUID(),
    now: () => performance.now(),
    newId: () => crypto.randomUUID(),
    random: seeded(freshSeed()),
    store: events,
    learner,
    decider: () => new AdaptiveDecider(learner),
  });
  return { session, learner, events };
}
