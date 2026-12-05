import { RightPanel } from "@/shared/components/workspace/RightPanel";

import { learnerNeeds } from "./learnerNeeds";

function AgentHint() {
  return (
    <p className="text-xs text-muted-foreground/70">
      Each material has its own chat with the agent. Open a lesson to find
      them.
    </p>
  );
}

/** The right panel of the learner pages: the personalised notes waiting for the teacher, if any. */
export function LearnersPanel({ notesToReview, whose }: { notesToReview: number; whose: string }) {
  return <RightPanel needs={learnerNeeds(notesToReview, whose)} agent={<AgentHint />} />;
}
