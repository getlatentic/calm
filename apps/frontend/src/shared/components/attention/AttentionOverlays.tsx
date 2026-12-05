import type { Session, SessionState } from "@calm/attention";

import { CheckinCard } from "./CheckinCard";
import { PromptPlacementContext, type PromptPlacement } from "./DockCard";
import { BreakCard, NoticingCard, ReflectionCard } from "./FollowUpCards";
import { SupportCard } from "./SupportCard";
import { AwarenessCard, ThoughtProbeCard } from "./ThoughtCards";

function Prompt({ session, overlay }: { session: Session; overlay: SessionState["overlay"] }) {
  switch (overlay?.kind) {
    case "probe":
      return <ThoughtProbeCard origin={overlay.origin} onSubmit={(state) => session.submitThought(state)} onSkip={() => session.skipProbe()} />;
    case "awareness":
      return <AwarenessCard onSubmit={(prior) => session.submitAwareness(prior)} />;
    case "checkin":
      return <CheckinCard onChoose={(choice) => session.respondToCheckin(choice)} />;
    case "support":
      return <SupportCard options={overlay.options} onChoose={(option) => session.chooseSupport(option)} />;
    case "noticing":
      return <NoticingCard label={overlay.label} body={overlay.body} onDone={() => session.completeNoticing()} />;
    case "reflection":
      return <ReflectionCard summary={overlay.summary} onSubmit={(helped) => session.submitReflection(helped, null)} />;
    case "break":
      return <BreakCard afterMs={overlay.afterMs} onChoose={(choice) => session.respondToBreak(choice)} />;
    default:
      return null;
  }
}

/**
 * Whatever the session is asking the learner right now: a thought check, the neutral check-in, the
 * support options and what follows them, a break, or nothing. The review is drawn by the agent.
 */
export function AttentionOverlays({
  session,
  overlay,
  placement,
}: {
  session: Session;
  overlay: SessionState["overlay"];
  placement: PromptPlacement;
}) {
  return (
    <PromptPlacementContext.Provider value={placement}>
      <Prompt session={session} overlay={overlay} />
    </PromptPlacementContext.Provider>
  );
}
