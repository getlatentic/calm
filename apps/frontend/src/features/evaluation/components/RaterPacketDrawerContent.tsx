import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import {
  formatMasteredSection,
  getCompactLearnerTraits,
  getLearnerSummary,
} from "../services/raterPresentation";
import { referenceAidsSummary } from "../services/wording";
import { H1PacketDetail, H2PacketDetail } from "../types";
import { EvaluationDisclosure } from "./EvaluationDisclosure";
import { ContextRow, DrawerSection, ObjectivesPanel, ReferenceSheetContent } from "./PacketMetaPanels";

/** Renders the H1 packet drawer with lesson reference details. */
export function H1DrawerContent({ detail }: { detail: H1PacketDetail }) {
  const referenceSummary = [
    detail.reference_sheet.subject,
    detail.reference_sheet.grade,
    detail.reference_sheet.term,
    detail.reference_sheet.week ? `Week ${detail.reference_sheet.week}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-5">
      <DrawerSection title="Lesson reference">
        <dl className="grid gap-3">
          <ContextRow label="Class" value={detail.reference_sheet.grade} />
          <ContextRow label="Subject" value={detail.reference_sheet.subject} />
          <ContextRow label="Subtopic" value={detail.reference_sheet.subtopic} />
        </dl>
      </DrawerSection>

      <EvaluationDisclosure summary={referenceSummary} title="Lesson reference sheet">
        <ReferenceSheetContent referenceSheet={detail.reference_sheet} />
      </EvaluationDisclosure>
    </div>
  );
}

function ReferenceHeading({ children }: { children: string }) {
  return <p className="text-sm font-semibold text-foreground">{children}</p>;
}

function ReferenceBlock({ heading, children }: { children: ReactNode; heading: string; }) {
  return (
    <div className="space-y-3">
      <ReferenceHeading>{heading}</ReferenceHeading>
      {children}
    </div>
  );
}

function MasteredSections({ sections }: { sections: H2PacketDetail["focal_learner"]["mastered_sections"] }) {
  if (sections.length === 0) {
    return <p className="text-sm text-muted-foreground">No mastered sections recorded.</p>;
  }
  return (
    <ul className="space-y-2">
      {sections.map((section, index) => (
        <li
          key={`${formatMasteredSection(section)}-${index}`}
          className="rounded-none border border-border bg-white px-4 py-3 text-sm text-muted-foreground"
        >
          {formatMasteredSection(section)}
        </li>
      ))}
    </ul>
  );
}

function CandidatePackButtons({
  candidates,
  onOpen,
}: {
  candidates: H2PacketDetail["candidates"];
  onOpen: (candidateId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {candidates.map((candidate) => (
        <Button
          key={candidate.candidate_id}
          type="button"
          variant="outline"
          onClick={() => onOpen(candidate.candidate_id)}
        >
          View full {candidate.label} pack
        </Button>
      ))}
    </div>
  );
}

function ReferenceAids({
  detail,
  onOpenCandidatePack,
}: {
  detail: H2PacketDetail;
  onOpenCandidatePack: (candidateId: string) => void;
}) {
  const { objectives, focal_learner: learner, candidates } = detail;
  return (
    <div className="space-y-5">
      <ReferenceBlock heading="Lesson objectives">
        <ObjectivesPanel objectives={objectives} />
      </ReferenceBlock>
      <ReferenceBlock heading="Mastered sections">
        <MasteredSections sections={learner.mastered_sections} />
      </ReferenceBlock>
      <ReferenceBlock heading="Full-pack references">
        <CandidatePackButtons candidates={candidates} onOpen={onOpenCandidatePack} />
      </ReferenceBlock>
    </div>
  );
}

/** Renders the H2 packet drawer with learner context and reference aids. */
export function H2DrawerContent({
  detail,
  onOpenCandidatePack,
}: {
  detail: H2PacketDetail;
  /** Opens the full-pack preview for one anonymous candidate. */
  onOpenCandidatePack: (candidateId: string) => void;
}) {
  const learnerTraits = getCompactLearnerTraits(detail.focal_learner.preferences);
  const hasTraits = learnerTraits.length > 0;
  const aidsSummary = referenceAidsSummary(detail.objectives.length, detail.focal_learner.mastered_sections.length);

  return (
    <div className="space-y-5">
      <DrawerSection title="Learner context">
        <p className="text-base font-semibold text-foreground">
          {getLearnerSummary(detail.focal_learner)}
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          This learner profile is the context used for the comparison in this revision note.
        </p>
        {hasTraits && (
          <dl className="space-y-3">
            {learnerTraits.map((trait) => (
              <ContextRow key={trait.key} label={trait.key} value={trait.value} />
            ))}
          </dl>
        )}
      </DrawerSection>

      <EvaluationDisclosure
        summary={aidsSummary}
        title="Reference aids"
      >
        <ReferenceAids detail={detail} onOpenCandidatePack={onOpenCandidatePack} />
      </EvaluationDisclosure>
    </div>
  );
}
