import type { HomeAnswer as HomeAnswerView } from "@/features/self-study/services/homeAnswer";

import { assertNever } from "@/shared/lib/assertNever";

import { AgentSaid, Suggestions, YouSaid } from "./ChatLines";

/** The learner's request, the reply to it, and the lessons that reply points to. */
export function HomeAnswer({ answer, onPick }: { answer: HomeAnswerView; onPick: (id: string) => void }) {
  switch (answer.kind) {
    case "matches":
    case "noMatch":
      return (
        <>
          <YouSaid>{answer.asked}</YouSaid>
          <AgentSaid>{answer.intro}</AgentSaid>
          <Suggestions
            items={answer.lessons.map((topic) => ({ id: topic.plan_version_id, label: topic.title }))}
            onPick={onPick}
          />
        </>
      );
    case "notAskedYet":
      return null;
    default:
      return assertNever(answer);
  }
}
