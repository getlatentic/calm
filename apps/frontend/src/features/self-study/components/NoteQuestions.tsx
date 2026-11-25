import { useState } from "react";

import { RichText } from "@calm/react";

import { refusalOf } from "@/features/self-study/api/selfStudy";
import { useAskAboutSection } from "@/features/self-study/hooks/useSelfStudy";

import { AgentSaid, YouSaid } from "./ChatLines";

/**
 * One question about the note and its answer. `logLength` is how long the attention helper's event
 * log was when it was asked, so it can be placed among the check-ins.
 */
export type Exchange = { question: string; answer: string | null; sectionTitle: string; logLength: number };

/** The guest's questions about the note, each answered from the section they are reading. */
export function useNoteQuestions(sessionId: string) {
  const ask = useAskAboutSection(sessionId);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  const send = (question: string, stepId: string, sectionTitle: string, logLength: number) => {
    const at = exchanges.length;
    setExchanges([...exchanges, { question, answer: null, sectionTitle, logLength }]);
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

/** One question and its answer, once it comes. */
export function NoteExchange({ exchange }: { exchange: Exchange }) {
  return (
    <div className="grid gap-2">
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
  );
}
