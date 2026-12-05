import type { Session, SessionState } from "@calm/attention";

import { CheckinCard } from "./CheckinCard";
import { type PromptPlacement, PromptPlacementContext } from "./DockCard";
import { BreakCard, NoticingCard, ReflectionCard } from "./FollowUpCards";
import { SupportCard } from "./SupportCard";
import { AwarenessCard, ThoughtProbeCard } from "./ThoughtCards";

function Prompt({ session, overlay }: { overlay: SessionState["overlay"]; session: Session }) {
  switch (overlay?.kind) {
    case "awareness":
      return <AwarenessCard onSubmit={(prior) => session.submitAwareness(prior)} />;
    case "break":
      return <BreakCard afterMs={overlay.afterMs} onChoose={(choice) => session.respondToBreak(choice)} />;
    case "checkin":
      return <CheckinCard onChoose={(choice) => session.respondToCheckin(choice)} />;
    case "noticing":
      return <NoticingCard body={overlay.body} label={overlay.label} onDone={() => session.completeNoticing()} />;
    case "probe":
      return (
        <ThoughtProbeCard
          origin={overlay.origin}
          onSkip={() => session.skipProbe()}
          onSubmit={(state) => session.submitThought(state)}
        />
      );
    case "reflection":
      return <ReflectionCard summary={overlay.summary} onSubmit={(helped) => session.submitReflection(helped, null)} />;
    case "support":
      return <SupportCard options={overlay.options} onChoose={(option) => session.chooseSupport(option)} />;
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
  overlay: SessionState["overlay"];
  placement: PromptPlacement;
  session: Session;
}) {
  return (
    <PromptPlacementContext.Provider value={placement}>
      <Prompt overlay={overlay} session={session} />
    </PromptPlacementContext.Provider>
  );
}
