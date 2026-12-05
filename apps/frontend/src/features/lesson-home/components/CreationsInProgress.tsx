import { useState } from "react";

import { LiveWork } from "@/features/content-chat/LiveWork";
import { failureLine } from "@/features/content/failure";
import { useGenerateContent } from "@/features/content/hooks/useContent";
import { useGenerationProgress } from "@/features/content/hooks/useGenerationProgress";
import { OverlineSection } from "@/shared/components/ui/Overline";
import { RuledList } from "@/shared/components/ui/RuledList";

import {
  type Creation,
  useCreationsInProgress,
} from "../hooks/useCreationsInProgress";
import { CreationRow } from "./CreationRow";

/** The agent's work on one material, read only while the row is open. */
function Work({
  creation,
  planVersionId,
}: {
  creation: Creation;
  planVersionId: string;
}) {
  const { info, stopped } = creation;
  const generate = useGenerateContent(planVersionId, info.type);
  const progress = useGenerationProgress(
    planVersionId,
    info.type,
    creation.running,
    stopped,
  );
  const label = info.label.toLowerCase();
  const title = stopped ? `The agent could not finish the ${label}` : `The agent is writing the ${label}`;
  const footer = stopped
    ? failureLine(generate.failure ?? "refused")
    : "It takes a few minutes. You can leave this page; the lesson page shows it when it is made.";
  return (
    <LiveWork
      events={progress}
      footer={footer}
      stopped={stopped}
      title={title}
    />
  );
}

/**
 * What the agent is writing for this lesson, a row for each, one open at a time. A row that is
 * not open says only what it is and how it stands, so several at once stay short.
 */
export function CreationsInProgress({
  planVersionId,
}: {
  planVersionId: null | string;
}) {
  const creations = useCreationsInProgress(planVersionId);
  const [chosen, setChosen] = useState<null | string | undefined>(undefined);
  if (!planVersionId || creations.length === 0) return null;
  const open = chosen === undefined ? creations[0].info.type : chosen;
  const rows = creations.map((creation) => {
    const isOpen = open === creation.info.type;
    return { creation, isOpen, toggledTo: isOpen ? null : creation.info.type };
  });

  return (
    <OverlineSection label="In progress" level="h3" title="In progress">
      <RuledList>
        {rows.map(({ creation, isOpen, toggledTo }) => (
          <CreationRow
            key={creation.info.type}
            creation={creation}
            isOpen={isOpen}
            onToggle={() => setChosen(toggledTo)}
          >
            <Work creation={creation} planVersionId={planVersionId} />
          </CreationRow>
        ))}
      </RuledList>
    </OverlineSection>
  );
}
