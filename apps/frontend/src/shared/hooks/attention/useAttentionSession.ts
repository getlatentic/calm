import { useEffect, useState, useSyncExternalStore } from "react";
import type { Intent, LessonManifest, Session, SessionState } from "@calm/attention";

import { createAttentionAgent, type AttentionAgent } from "@/shared/lib/attention/createAttentionAgent";

const TICK_MS = 500;

/**
 * The agent for one reading of a note: its session, and its state as the page should draw it. While
 * a lesson is under way it ticks twice a second, tells the session when the tab is hidden, and hands
 * each request to move the learner to the page. Leaving the page keeps what was recorded.
 */
export function useAttentionSession(
  manifest: LessonManifest,
  learnerKey: string,
  onIntent: (intent: Intent) => void,
): { agent: AttentionAgent; session: Session; state: SessionState } {
  const [agent] = useState(() => createAttentionAgent(manifest, learnerKey));
  const { session } = agent;
  const state = useSyncExternalStore(
    (notify) => session.subscribe(() => notify()),
    () => session.getState(),
  );
  const active = state.phase === "active";

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => session.tick(), TICK_MS);
    return () => clearInterval(timer);
  }, [active, session]);

  useEffect(() => {
    const onVisibility = () => session.setContext({ tabVisible: document.visibilityState === "visible" });
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [session]);

  useEffect(() => session.onIntent(onIntent), [session, onIntent]);

  // A note written section by section reaches the session as each section is added.
  useEffect(() => session.extendLesson(manifest), [session, manifest]);

  useEffect(() => () => agent.events.flush(), [agent]);

  return { agent, session, state };
}
