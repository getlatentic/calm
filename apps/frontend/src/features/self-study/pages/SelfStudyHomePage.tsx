import { useState } from "react";

import { refusalOf } from "@/features/self-study/api/selfStudy";
import { AskBox } from "@/features/self-study/components/AskBox";
import {
  AgentSaid,
  Suggestions,
  YouSaid,
} from "@/features/self-study/components/ChatLines";
import { DemoCard } from "@/features/self-study/components/DemoCard";
import { TypedRequest } from "@/features/self-study/components/TypedRequest";
import { requestFor } from "@/features/self-study/services/request";
import { SelfStudyShell } from "@/features/self-study/components/SelfStudyShell";
import {
  useStartSession,
  useTopics,
} from "@/features/self-study/hooks/useSelfStudy";
import { matchTopics } from "@/features/self-study/services/matchTopics";

/**
 * Where self-study starts: the guided demo first, then one box and the lessons that are ready. A
 * request is matched to the lessons by its words; anything outside them gets a plain no and the
 * topics that are ready. Once a request is answered, the answer carries the lessons, so the full
 * list steps aside.
 */
export function SelfStudyHomePage() {
  const { data: topics = [], isLoading, isError } = useTopics();
  const start = useStartSession();
  const [asked, setAsked] = useState<string | null>(null);
  // The guided demo types its request into the box and sends it before the lesson opens.
  const [demoRequest, setDemoRequest] = useState<string | null>(null);

  const matched = asked ? matchTopics(asked, topics) : [];
  const chips = (list: typeof topics) =>
    list.map((topic) => ({ id: topic.plan_version_id, label: topic.title }));
  const refused = refusalOf(start.error);
  const pick = (id: string) => start.mutate({ planVersionId: id, guided: false });
  const demo = topics[0];

  return (
    <SelfStudyShell>
      <main className="mx-auto grid w-full max-w-[42rem] content-start gap-5 px-4 py-10 sm:py-16">
        <header className="grid gap-1.5">
          <h1 className="text-[1.75rem] font-semibold text-ink">
            What would you like to study?
          </h1>
          <p className="text-[15px] text-ink-2">
            Read your class’s note on a topic, with a helper that checks in
            when you look away from it.
          </p>
        </header>
        {demo && !asked ? (
          <DemoCard
            topic={demo}
            busy={demoRequest !== null}
            onStart={() => setDemoRequest(requestFor(demo.title))}
          />
        ) : null}
        {asked ? <YouSaid>{asked}</YouSaid> : null}
        {asked && matched.length > 0 ? (
          <AgentSaid>
            {matched.length === 1
              ? "This lesson matches:"
              : "These lessons match:"}
          </AgentSaid>
        ) : null}
        {asked && matched.length === 0 ? (
          <AgentSaid>
            That isn't in the lessons yet, so I can't write a note on it here.
            These are ready:
          </AgentSaid>
        ) : null}
        {asked ? (
          <Suggestions
            items={chips(matched.length > 0 ? matched : topics.slice(0, 6))}
            onPick={pick}
          />
        ) : null}
        {demo && demoRequest !== null ? (
          <TypedRequest
            text={demoRequest}
            onSent={() => start.mutate({ planVersionId: demo.plan_version_id, guided: true }, { onError: () => setDemoRequest(null) })}
          />
        ) : (
          <AskBox
            placeholder="For example: I keep mixing up equivalent fractions"
            onSend={setAsked}
            busy={start.isPending}
          />
        )}
        {refused === "too_many_requests" ? (
          <p className="text-sm text-danger-ink">
            You've started several notes this hour. Try again a little later.
          </p>
        ) : null}
        {start.isError && refused !== "too_many_requests" ? (
          <p className="text-sm text-danger-ink">
            That lesson couldn't be opened just now. Please try again.
          </p>
        ) : null}
        {asked ? null : (
          <section className="grid gap-2.5" aria-label="Topics from your class">
            <h2 className="text-xs font-semibold text-ink-2">
              Or pick a topic from your class
            </h2>
            {isLoading ? (
              <p className="text-sm text-ink-2">Loading lessons…</p>
            ) : null}
            {isError ? (
              <p className="text-sm text-danger-ink">
                The lessons couldn't be loaded. Please refresh in a moment.
              </p>
            ) : null}
            {!isLoading && !isError && topics.length === 0 ? (
              <p className="text-sm text-ink-2">
                No lessons are open for self-study yet.
              </p>
            ) : null}
            <Suggestions
              items={chips(topics)}
              onPick={pick}
            />
          </section>
        )}
      </main>
    </SelfStudyShell>
  );
}
