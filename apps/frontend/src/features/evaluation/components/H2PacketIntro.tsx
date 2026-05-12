"use client";

import { ContextRow, ObjectivesPanel } from "./PacketMetaPanels";
import { PacketIntroFrame } from "./PacketIntroShared";
import { getCompactLearnerTraits, getLearnerSummary } from "../services/raterPresentation";
import { H2PacketDetail } from "../types";

/** Renders the H2 packet orientation screen before the live comparison opens. */
export function H2PacketIntro({
  completedCount,
  detail,
  onContinue,
  packetPosition,
  queueLength,
  remainingCount,
  sessionName,
}: {
  completedCount: number;
  detail: H2PacketDetail;
  onContinue: () => void;
  packetPosition: number | null;
  queueLength: number;
  remainingCount: number;
  sessionName: string;
}) {
  const learnerTraits = getCompactLearnerTraits(detail.focal_learner.preferences);
  const criteria = [
    ...detail.rubric.map((criterion) => criterion.label),
    detail.clarity_diagnostic.label,
  ];

  return (
    <PacketIntroFrame
      continueLabel="Start review"
      criteria={criteria}
      description="Use the learner context and objectives on the right, then compare the learner version against the standard version section by section."
      headline="This packet asks you to judge whether the learner version is a better fit without losing the lesson goal."
      laneLabel="Learner-comparison packet"
      middleColumn={
        <>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
              Learner context
            </p>
            <p className="text-2xl font-semibold leading-snug text-[color:var(--ink)]">
              {getLearnerSummary(detail.focal_learner)}
            </p>
          </div>

          <dl className="space-y-4">
            {learnerTraits.map((trait) => (
              <ContextRow key={trait.key} label={trait.key} value={trait.value} />
            ))}
          </dl>
        </>
      }
      objectivesColumn={
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
            Lesson objectives
          </p>
          <ObjectivesPanel objectives={detail.objectives} />
        </div>
      }
      onContinue={onContinue}
      progress={{ completedCount, packetPosition, queueLength, remainingCount }}
      sessionName={sessionName}
    />
  );
}
