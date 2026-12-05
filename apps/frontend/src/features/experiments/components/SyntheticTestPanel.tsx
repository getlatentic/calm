import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { ExperimentReadiness } from "../lib/experiments";
import { useSyntheticHarness } from "../hooks/useSyntheticHarness";
import { LessonContext, SyntheticContextStep } from "./SyntheticContextStep";
import { SyntheticRunStatus } from "./SyntheticRunStatus";
import { Stack } from "./ExperimentLayout";
import { PhaseHeading, StepHint, StepLine, StepNumber } from "./SyntheticSteps";
import { Card, CardContent } from "@/shared/components/ui/card";

function FinePrint({ children }: { children: ReactNode }) {
  return <p className="text-[11px] text-muted-foreground">{children}</p>;
}

function PanelIntro() {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">
        Pre-test (synthetic) — dry run
      </p>
      <FinePrint>
        A teacher-in-the-loop rehearsal of the pipeline with synthetic students + expert-teacher
        raters. Independent of the real focal learners and real raters.
      </FinePrint>
    </div>
  );
}

function FullLoop({ children }: { children: ReactNode }) {
  return <div className="space-y-2 border-t border-border pt-3">{children}</div>;
}

function StatusMessage({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
      {children}
    </p>
  );
}

function HarnessStep({
  number,
  label,
  onClick,
  pending,
  disabled,
}: {
  number: number;
  label: string;
  onClick: () => void;
  pending: boolean;
  disabled: boolean;
}) {
  return (
    <StepLine>
      <StepNumber number={number} />
      <Button size="sm" variant="secondary" onClick={onClick} disabled={disabled} isLoading={pending}>
        {label}
      </Button>
    </StepLine>
  );
}

type Harness = ReturnType<typeof useSyntheticHarness>;

function GenerateSteps({ harness }: { harness: Harness }) {
  return (
    <>
      <PhaseHeading>Generate &amp; validate · H1</PhaseHeading>
      <HarnessStep
        number={2}
        label="Generate study packs — C0–C3 (Run H1)"
        onClick={harness.generateH1}
        pending={harness.launching}
        disabled={harness.busy}
      />
      <StepHint>
        Compiles C0–C3 from the approved lesson plan and stages C4 (a copy of C3) for review.
      </StepHint>

      <HarnessStep
        number={3}
        label="Synthetic teacher reviews C3 → C4"
        onClick={harness.reviewC3}
        pending={harness.reviewing}
        disabled={harness.busy}
      />
    </>
  );
}

function PersonaliseSteps({ harness }: { harness: Harness }) {
  const answerDisabled = harness.busy || !harness.basePackApproved;
  const needsBasePack = !harness.basePackApproved;
  return (
    <>
      <PhaseHeading>Personalise · H2</PhaseHeading>
      <HarnessStep
        number={4}
        label="Synthetic class answers the diagnostic (seeds H2)"
        onClick={harness.answerDiagnostic}
        pending={harness.answering}
        disabled={answerDisabled}
      />
      {needsBasePack && (
        <StepHint tone="warning">
          Approve the class-level base pack first to unlock the synthetic class.
        </StepHint>
      )}

      <HarnessStep
        number={5}
        label="Run H2 (P0/P1 personalisation per band)"
        onClick={harness.runH2}
        pending={harness.launching}
        disabled={harness.busy}
      />
    </>
  );
}

function EvaluateStep({ harness }: { harness: Harness }) {
  return (
    <>
      <PhaseHeading>Evaluate</PhaseHeading>
      <HarnessStep
        number={6}
        label="Synthetic rate (expert teachers)"
        onClick={harness.rateAll}
        pending={harness.rating}
        disabled={harness.busy}
      />
    </>
  );
}

/**
 * Research-only synthetic harness, sequenced as the teacher-in-the-loop flow:
 * (1) lesson context/subtopic → (2) generate the C0–C3 study packs from the approved
 * lesson plan → (3) synthetic teacher reviews C3 and finalises C4 → (4–5) the synthetic
 * class + survey seed H2 personalisation (P0/P1) → (6) synthetic raters score. A one-click
 * "full loop" runs teacher → export → rate. Streamed live over a WebSocket.
 */
export function SyntheticTestPanel({
  experimentId,
  readiness,
  context,
}: {
  experimentId: string;
  readiness?: ExperimentReadiness;
  context?: LessonContext;
}) {
  const harness = useSyntheticHarness(experimentId, readiness);

  return (
    <Card className="[--card-spacing:--spacing(4)]"><CardContent className="space-y-4">
      <PanelIntro />

      <SyntheticRunStatus progress={harness.progress} />

      <Stack gap={3}>
        <SyntheticContextStep context={context} defaults={harness.defaults} />
        <GenerateSteps harness={harness} />
        <PersonaliseSteps harness={harness} />
        <EvaluateStep harness={harness} />
      </Stack>

      <FullLoop>
        <Button size="sm" onClick={harness.runFullLoop} disabled={harness.busy} isLoading={harness.looping}>
          Run full synthetic loop (teacher → export → rate)
        </Button>
        <FinePrint>
          One click runs the teacher review + rating and auto-exports packets (C0–C3 ship
          immediately; C4 ships once the teacher approves it). Generate the packs (step 2) first.
        </FinePrint>
      </FullLoop>

      {harness.status && <StatusMessage>{harness.status}</StatusMessage>}
    </CardContent></Card>
  );
}
