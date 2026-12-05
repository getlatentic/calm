import type { ReactNode } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { misconceptionText } from "../services/raterPresentation";
import { EvaluationObjectiveState } from "../types";
import { Eyebrow } from "./Eyebrow";

/**
 * Friendly rater-facing labels for the assigned-band enum
 * (`remediate` / `reinforce` / `extend`). The thesis taxonomy is hidden
 * from raters; they see the suggested study direction in plain English.
 */
const BAND_LABELS: Record<string, string> = {
  remediate: "Needs more practice",
  reinforce: "On track",
  extend: "Ready for extension",
};

/** Rater-friendly labels for low/medium/high signal enums. */
const SIGNAL_LABELS: Record<string, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

function friendlyBand(band: null | string | undefined): string {
  if (!band) {
    return "—";
  }
  return BAND_LABELS[band.toLowerCase()] ?? band;
}

function friendlySignal(value: null | string | undefined): string {
  if (!value) {
    return "—";
  }
  return SIGNAL_LABELS[value.toLowerCase()] ?? value;
}

function objectiveLabel(state: EvaluationObjectiveState, ordinal: number): string {
  const text = state.objective_text?.trim();
  return text ? `Objective ${ordinal}: ${text}` : `Objective ${ordinal}`;
}

function StateRow({ state, index }: { index: number; state: EvaluationObjectiveState }) {
  const ordinal = index + 1;
  const misconception = misconceptionText(state) ?? "None recorded";
  return (
    <TableRow>
      <TableCell className="leading-snug">{objectiveLabel(state, ordinal)}</TableCell>
      <TableCell className="font-medium">{friendlyBand(state.band)}</TableCell>
      <TableCell>{friendlySignal(state.confidence)}</TableCell>
      <TableCell>{friendlySignal(state.perceived_difficulty)}</TableCell>
      <TableCell className="leading-snug">{misconception}</TableCell>
    </TableRow>
  );
}

function StatePanel({ title, hint, children }: { children: ReactNode; hint: string; title: string }) {
  return (
    <div className="space-y-3 rounded-none border border-border bg-muted p-4">
      <div className="space-y-1">
        <Eyebrow>{title}</Eyebrow>
        <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function TableScroll({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>;
}

/**
 * Render the per-objective learner-state card for the H2 worksheet.
 *
 * One row per lesson objective with the assigned study profile, confidence,
 * perceived difficulty, and any recorded misconception — the same evidence
 * the rater needs to judge whether the personalised version fits this
 * learner. Returns `null` when no per-objective state is on the wire
 * (the caller can keep the surrounding layout simple).
 */
export function LearnerObjectiveStateTable({
  states,
  title = "Per-objective learner state",
  hint = "What this learner needs, objective by objective. Use this to judge whether the learner version fits.",
}: {
  hint?: string;
  states: EvaluationObjectiveState[] | undefined;
  title?: string;
}) {
  if (!states || states.length === 0) {
    return null;
  }
  return (
    <StatePanel hint={hint} title={title}>
      <TableScroll>
        <Table className="text-foreground">
          <TableHeader>
            <TableRow>
              <TableHead>Objective</TableHead>
              <TableHead>Profile</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Difficulty</TableHead>
              <TableHead>Misconception</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {states.map((state, index) => (
              <StateRow key={state.lesson_objective_id} index={index} state={state} />
            ))}
          </TableBody>
        </Table>
      </TableScroll>
    </StatePanel>
  );
}
