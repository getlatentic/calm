import { type H2HeaderInput, h2HeaderView, type H2HeaderView } from "../services/h2HeaderView";
import {
  CellNote,
  CellStack,
  CellText,
  CellTitle,
  ContextCell,
  ContextGrid,
  HeaderCard,
  HeaderTitle,
  ProgressItem,
  ProgressRow,
} from "./H2PacketHeaderParts";
import { PacketBriefButton } from "./PacketActions";

/** The words the header shows for the section in view. */
export type H2HeaderCopy = {
  activeObjectiveText: string;
  activeSectionTitle?: null | string;
  learnerSummary: string;
  sectionStatus: string;
};

type H2PacketHeaderProps = {
  copy: H2HeaderCopy;
  /** Counts and names the header turns into its position, scope and lesson lines. */
  facts: H2HeaderInput;
  onOpenPacketBrief?: () => void;
};

function HeaderProgress({
  view,
  activeSectionTitle,
  onOpenPacketBrief,
}: {
  activeSectionTitle?: null | string;
  onOpenPacketBrief?: () => void;
  view: H2HeaderView;
}) {
  return (
    <ProgressRow action={onOpenPacketBrief && <PacketBriefButton size="sm" onOpen={onOpenPacketBrief} />}>
      <ProgressItem tone="muted">{view.sectionPosition}</ProgressItem>
      <ProgressItem tone="accent">{view.scopeLabel}</ProgressItem>
      {activeSectionTitle && <ProgressItem tone="quiet">{activeSectionTitle}</ProgressItem>}
    </ProgressRow>
  );
}

function HeaderContext({ view, copy }: { copy: H2HeaderCopy; view: H2HeaderView; }) {
  return (
    <ContextGrid>
      <ContextCell edge="first" label="Lesson focus">
        <CellTitle>{view.lessonFocus}</CellTitle>
        {view.secondaryLessonLine && <CellNote offset="small">{view.secondaryLessonLine}</CellNote>}
      </ContextCell>

      <ContextCell edge="second" label="Active objective">
        <CellText>{copy.activeObjectiveText}</CellText>
        <CellNote offset="medium">{view.misconceptionNote}</CellNote>
      </ContextCell>

      <ContextCell edge="third" label="Learner profile in view">
        <CellStack>
          <CellTitle>{copy.learnerSummary}</CellTitle>
          {view.learnerTraitSummary && <CellNote>{view.learnerTraitSummary}</CellNote>}
          {view.masteredNote && <CellNote>{view.masteredNote}</CellNote>}
        </CellStack>
      </ContextCell>

      <ContextCell accent edge="last" label="Section status">
        <CellText>{copy.sectionStatus}</CellText>
      </ContextCell>
    </ContextGrid>
  );
}

/** Renders the compact H2 section orientation strip. */
export function H2PacketHeader({ facts, copy, onOpenPacketBrief }: H2PacketHeaderProps) {
  const view = h2HeaderView(facts);

  return (
    <HeaderCard>
      <HeaderProgress activeSectionTitle={copy.activeSectionTitle} view={view} onOpenPacketBrief={onOpenPacketBrief} />

      <HeaderTitle title="Compare the candidate versions">
        Decide how well each candidate version fits this learner without losing the lesson goal.
      </HeaderTitle>

      <HeaderContext copy={copy} view={view} />
    </HeaderCard>
  );
}
