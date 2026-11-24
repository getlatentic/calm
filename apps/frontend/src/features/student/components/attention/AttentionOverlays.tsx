import type { Session, SessionState } from "@calm/attention";

import { CheckinCard } from "./CheckinCard";
import { BreakDialog, NoticingDialog, ReflectionDialog } from "./FollowUpDialogs";
import { SupportDialog } from "./SupportDialog";
import { AwarenessDialog, ThoughtProbeDialog } from "./ThoughtDialogs";

/**
 * Whatever the session is asking the learner right now: a thought check, the neutral check-in, the
 * support options and what follows them, a break, or nothing. The review is drawn by the agent.
 */
export function AttentionOverlays({ session, overlay }: { session: Session; overlay: SessionState["overlay"] }) {
  switch (overlay?.kind) {
    case "probe":
      return <ThoughtProbeDialog origin={overlay.origin} onSubmit={(state) => session.submitThought(state)} onSkip={() => session.skipProbe()} />;
    case "awareness":
      return <AwarenessDialog onSubmit={(prior) => session.submitAwareness(prior)} />;
    case "checkin":
      return <CheckinCard onChoose={(choice) => session.respondToCheckin(choice)} />;
    case "support":
      return <SupportDialog options={overlay.options} onChoose={(option) => session.chooseSupport(option)} />;
    case "noticing":
      return <NoticingDialog label={overlay.label} body={overlay.body} onDone={() => session.completeNoticing()} />;
    case "reflection":
      return <ReflectionDialog summary={overlay.summary} onSubmit={(helped) => session.submitReflection(helped, null)} />;
    case "break":
      return <BreakDialog afterMs={overlay.afterMs} onChoose={(choice) => session.respondToBreak(choice)} />;
    default:
      return null;
  }
}
