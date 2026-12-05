import { type AttentionAgentProps, useAttentionAgent } from "@/shared/hooks/attention/useAttentionAgent";

import { AttentionModals } from "./AttentionModals";
import { AttentionOverlays } from "./AttentionOverlays";
import { AttentionPanel } from "./AttentionPanel";
import { SelfReportButton } from "./SelfReportButton";

/**
 * The adaptive attention agent beside a note, its prompts in a corner dock. It is off until the
 * learner sets it up. While on, it reads where the learner is in the note, may offer a neutral
 * check-in or a thought check, helps them back with support from the note, and at the end
 * suggests what to change for them.
 */
export function AttentionAgent(props: AttentionAgentProps) {
  const agent = useAttentionAgent(props);
  const { session, state } = agent;
  const showSelfReport = state.phase === "active" && state.overlay === null;
  const handlers = {
    onSetup: () => session.begin(),
    onPause: () => session.pauseSupport(),
    onResume: () => session.resumeSupport(),
    onFinish: () => session.finish(),
    onReview: agent.openReview,
  };
  return (
    <>
      <AttentionPanel handlers={handlers} state={state} />
      <AttentionModals agent={agent} />
      {showSelfReport && <SelfReportButton floating onReport={() => session.selfCaught()} />}
      <AttentionOverlays overlay={state.overlay} placement="dock" session={session} />
    </>
  );
}
