import type { Intent, LessonManifest, Session, SessionState } from "@calm/attention";

import { useEffect, useState, useSyncExternalStore } from "react";

import { type AttentionAgent, createAttentionAgent } from "@/shared/lib/attention/createAttentionAgent";

import { useInteractionSignals } from "./useInteractionSignals";

const TICK_MS = 500;

/**
 * The agent for one reading of a note: its session, and its state as the page should draw it. While
 * a lesson is under way it ticks twice a second, records what the learner does on the page, and
 * hands each request to move the learner to the page. When the tab is hidden the camera goes off,
 * and it comes back on when the learner returns, unless they had paused it themselves. Leaving the
 * page keeps what was recorded.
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
    if (!active) {
      return undefined;
    }
    const timer = setInterval(() => session.tick(), TICK_MS);
    return () => clearInterval(timer);
  }, [active, session]);

  useEffect(() => {
    let pausedWhileAway = false;
    const onVisibility = () => {
      const visible = document.visibilityState === "visible";
      session.setContext({ tabVisible: visible });
      const { sensor } = session.getState();
      if (!visible && sensor.kind === "camera" && sensor.consent === "granted") {
        session.pauseSupport("away");
        pausedWhileAway = true;
      } else if (visible && pausedWhileAway) {
        pausedWhileAway = false;
        session.resumeSupport("away");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [session]);

  useInteractionSignals(session, active);

  useEffect(() => session.onIntent(onIntent), [session, onIntent]);

  useEffect(() => () => agent.events.flush(), [agent]);

  return { agent, session, state };
}
