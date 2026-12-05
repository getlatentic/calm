import { RichText } from "@calm/react";
import { useState } from "react";

import { refusalOf } from "@/features/self-study/api/selfStudy";
import { useAskAboutSection } from "@/features/self-study/hooks/useSelfStudy";

import { AgentSaid, Exchange as ExchangeBox, Prose, YouSaid } from "./ChatLines";
import { SmallHint } from "./Text";

/**
 * One question about the note and its answer. `logLength` is how long the attention helper's event
 * log was when it was asked, so it can be placed among the check-ins.
 */
export type Exchange = { answer: null | string; logLength: number; question: string; sectionTitle: string };

/** The guest's questions about the note, each answered from the section they are reading. */
export function useNoteQuestions(sessionId: string) {
  const ask = useAskAboutSection(sessionId);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  const settle = (at: number, answer: string) =>
    setExchanges((current) => current.map((exchange, index) => (index === at ? { ...exchange, answer } : exchange)));

  const send = (question: string, stepId: string, sectionTitle: string, logLength: number) => {
    const at = exchanges.length;
    setExchanges([...exchanges, { question, answer: null, sectionTitle, logLength }]);
    ask.mutate(
      { stepId, question },
      {
        onSuccess: (reply) =>
          settle(at, reply.refused ? "That is outside this section. Try asking about what it covers." : reply.answer),
        onError: (error) =>
          settle(
            at,
            refusalOf(error) === "too_many_requests"
              ? "You've asked a lot this hour. Try again a little later."
              : "I couldn't answer that just now. Please try again.",
          ),
      },
    );
  };

  return { exchanges, send, busy: ask.isPending };
}

function Reply({ answer, sectionTitle }: { answer: null | string; sectionTitle: string }) {
  if (answer === null) {
    return <SmallHint role="status">Thinking…</SmallHint>;
  }
  return (
    <>
      <AgentSaid>
        <Prose>
          <RichText text={answer} />
        </Prose>
      </AgentSaid>
      <SmallHint>About: {sectionTitle}</SmallHint>
    </>
  );
}

/** One question and its answer, once it comes. */
export function NoteExchange({ exchange }: { exchange: Exchange }) {
  return (
    <ExchangeBox>
      <YouSaid>{exchange.question}</YouSaid>
      <Reply answer={exchange.answer} sectionTitle={exchange.sectionTitle} />
    </ExchangeBox>
  );
}
