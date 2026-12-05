import { h2HeaderView, type H2HeaderInput, type H2HeaderView } from "../services/h2HeaderView";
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
  activeSectionTitle?: string | null;
  learnerSummary: string;
  sectionStatus: string;
};

type H2PacketHeaderProps = {
  /** Counts and names the header turns into its position, scope and lesson lines. */
  facts: H2HeaderInput;
  copy: H2HeaderCopy;
  onOpenPacketBrief?: () => void;
};

function HeaderProgress({
  view,
  activeSectionTitle,
  onOpenPacketBrief,
}: {
  view: H2HeaderView;
  activeSectionTitle?: string | null;
  onOpenPacketBrief?: () => void;
}) {
  return (
    <ProgressRow action={onOpenPacketBrief && <PacketBriefButton onOpen={onOpenPacketBrief} size="sm" />}>
      <ProgressItem tone="muted">{view.sectionPosition}</ProgressItem>
      <ProgressItem tone="accent">{view.scopeLabel}</ProgressItem>
      {activeSectionTitle && <ProgressItem tone="quiet">{activeSectionTitle}</ProgressItem>}
    </ProgressRow>
  );
}

function HeaderContext({ view, copy }: { view: H2HeaderView; copy: H2HeaderCopy }) {
  return (
    <ContextGrid>
      <ContextCell label="Lesson focus" edge="first">
        <CellTitle>{view.lessonFocus}</CellTitle>
        {view.secondaryLessonLine && <CellNote offset="small">{view.secondaryLessonLine}</CellNote>}
      </ContextCell>

      <ContextCell label="Active objective" edge="second">
        <CellText>{copy.activeObjectiveText}</CellText>
        <CellNote offset="medium">{view.misconceptionNote}</CellNote>
      </ContextCell>

      <ContextCell label="Learner profile in view" edge="third">
        <CellStack>
          <CellTitle>{copy.learnerSummary}</CellTitle>
          {view.learnerTraitSummary && <CellNote>{view.learnerTraitSummary}</CellNote>}
          {view.masteredNote && <CellNote>{view.masteredNote}</CellNote>}
        </CellStack>
      </ContextCell>

      <ContextCell label="Section status" edge="last" accent>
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
      <HeaderProgress view={view} activeSectionTitle={copy.activeSectionTitle} onOpenPacketBrief={onOpenPacketBrief} />

      <HeaderTitle title="Compare the candidate versions">
        Decide how well each candidate version fits this learner without losing the lesson goal.
      </HeaderTitle>

      <HeaderContext view={view} copy={copy} />
    </HeaderCard>
  );
}
