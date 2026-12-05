import { askPlaceholder } from "@/features/self-study/services/readingScreen";

import { ChatDock } from "./ChatDock";
import { AgentSaid } from "./ChatLines";
import { ChatTimeline } from "./ChatTimeline";
import { CheckinStep } from "./checkin/CheckinStep";
import { ReadingChatFooter } from "./ReadingChatFooter";
import type { ReadingScreen } from "./readingScreenType";

/** The chat in the corner: the lesson's questions and check-ins as one conversation, and the box to ask in. */
export function ReadingChat({ screen }: { screen: ReadingScreen }) {
  const { reading, actions, refocusable, reflecting, heading, rows, where } = screen;
  const { chatRef, launcherRef } = screen;
  const { questions, checkins, manifest, strategy, helper, state, sectionIds, current, sessionData } = reading;
  const chat = { open: reading.chatOpen, onOpenChange: reading.setChatOpen, waiting: reading.waiting };
  const refs = { panel: chatRef, launcher: launcherRef };
  const history = { exchanges: questions.exchanges, checkins, manifest, strategy, reflecting };

  return (
    <ChatDock
      chat={chat}
      refs={refs}
      footer={
        <ReadingChatFooter
          refocusable={refocusable}
          onRefocus={() => helper.selfCaught()}
          placeholder={askPlaceholder(current?.title)}
          busy={questions.busy}
          onSend={actions.askAboutSection}
        />
      }
    >
      <AgentSaid>Here’s the lesson your class used. Ask me anything about it here.</AgentSaid>
      <ChatTimeline history={history} onSeeHow={() => sessionData.show(true)} />
      {state.overlay && (
        <CheckinStep
          session={helper}
          overlay={state.overlay}
          context={{ label: heading, rows, where, sectionIds }}
        />
      )}
    </ChatDock>
  );
}
