import { useState } from "react";

import { RichText } from "@calm/react";

import { refusalOf } from "@/features/self-study/api/selfStudy";
import { useAskAboutSection } from "@/features/self-study/hooks/useSelfStudy";

import { AgentSaid, YouSaid } from "./ChatLines";

type Exchange = { question: string; answer: string | null; sectionTitle: string };

/** The guest's questions about the note, each answered from the section they are reading. */
export function useNoteQuestions(sessionId: string) {
  const ask = useAskAboutSection(sessionId);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  const send = (question: string, stepId: string, sectionTitle: string) => {
    const at = exchanges.length;
    setExchanges([...exchanges, { question, answer: null, sectionTitle }]);
    ask.mutate(
      { stepId, question },
      {
        onSuccess: (reply) => settle(at, reply.refused ? "That is outside this section. Try asking about what it covers." : reply.answer),
        onError: (error) =>
          settle(at, refusalOf(error) === "too_many_requests" ? "You've asked a lot this hour. Try again a little later." : "I couldn't answer that just now. Please try again."),
      },
    );
  };

  const settle = (at: number, answer: string) =>
    setExchanges((current) => current.map((exchange, index) => (index === at ? { ...exchange, answer } : exchange)));

  return { exchanges, send, busy: ask.isPending };
}

/** The questions and answers so far, in the order asked. */
export function NoteQuestionThread({ exchanges }: { exchanges: Exchange[] }) {
  return (
    <>
      {exchanges.map((exchange, index) => (
        <div key={index} className="grid gap-2">
          <YouSaid>{exchange.question}</YouSaid>
          {exchange.answer === null ? (
            <p className="text-xs text-ink-2" role="status">
              Thinking…
            </p>
          ) : (
            <>
              <AgentSaid>
                <div className="prose prose-sm max-w-none text-ink">
                  <RichText text={exchange.answer} />
                </div>
              </AgentSaid>
              <p className="text-xs text-ink-2">About: {exchange.sectionTitle}</p>
            </>
          )}
        </div>
      ))}
    </>
  );
}
