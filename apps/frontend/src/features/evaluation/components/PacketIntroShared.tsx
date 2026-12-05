import { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { introRevisionNoteLabel } from "../services/queuePosition";
import { formatRaterDisplayName } from "../services/raterPresentation";
import { Eyebrow } from "./Eyebrow";
import {
  CriteriaBox,
  Description,
  ExtraSection,
  Headline,
  IntroActions,
  IntroCard,
  IntroColumns,
  IntroLayout,
  SideColumn,
  StatusPill,
  StatusRow,
  WelcomeColumn,
  WelcomeHeading,
} from "./PacketIntroParts";

type PacketIntroProgress = {
  packetPosition: number | null;
  queueLength: number;
  completedCount: number;
  remainingCount: number;
};

/** The words of the orientation screen. */
export type PacketIntroCopy = {
  laneLabel: string;
  headline: string;
  description: string;
  criteria: string[];
  continueLabel: string;
};

/** What fills the three columns, and the optional full-width section below them (e.g. the H2 per-objective state card). */
export type PacketIntroColumns = {
  middle: ReactNode;
  objectives: ReactNode;
  extra?: ReactNode;
};

/** Who is reviewing, how far along, and the actions at the foot of the screen. */
export type PacketIntroSession = {
  sessionName: string;
  progress: PacketIntroProgress;
  onContinue: () => void;
  secondaryAction?: ReactNode;
};

function IntroStatus({ laneLabel, progress }: { laneLabel: string; progress: PacketIntroProgress }) {
  const positionLabel = introRevisionNoteLabel(progress.packetPosition, progress.queueLength);
  return (
    <StatusRow>
      <StatusPill>{laneLabel}</StatusPill>
      {positionLabel && <StatusPill>{positionLabel}</StatusPill>}
      <StatusPill>
        {progress.completedCount} done · {progress.remainingCount} left
      </StatusPill>
    </StatusRow>
  );
}

/**
 * Provides the shared orientation frame shown before each packet review begins.
 */
export function PacketIntroFrame({
  copy,
  columns,
  session,
}: {
  copy: PacketIntroCopy;
  columns: PacketIntroColumns;
  session: PacketIntroSession;
}) {
  return (
    <IntroLayout>
      <IntroCard>
        <IntroStatus laneLabel={copy.laneLabel} progress={session.progress} />

        <IntroColumns>
          <WelcomeColumn>
            <Eyebrow size="wide">Expert rater</Eyebrow>
            <WelcomeHeading name={formatRaterDisplayName(session.sessionName)} />
            <Headline>{copy.headline}</Headline>
            <Description>{copy.description}</Description>
            <CriteriaBox criteria={copy.criteria} />
          </WelcomeColumn>
          <SideColumn>{columns.middle}</SideColumn>
          <SideColumn>{columns.objectives}</SideColumn>
        </IntroColumns>

        {columns.extra && <ExtraSection>{columns.extra}</ExtraSection>}
      </IntroCard>

      <IntroActions>
        {session.secondaryAction}
        <Button onClick={session.onContinue} type="button">
          {copy.continueLabel}
        </Button>
      </IntroActions>
    </IntroLayout>
  );
}
