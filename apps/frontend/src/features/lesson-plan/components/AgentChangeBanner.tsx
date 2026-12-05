import { type ReactNode, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Stack } from "@/shared/components/ui/Layout";
import { ErrorText } from "@/shared/components/ui/Text";

import type { PlanDiff } from "../lib/planDiff";

import { changeSummary } from "../lib/changeSummary";
import { PlanDiffView } from "./PlanDiffView";

function ChangeBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 bg-accent px-4 py-3 text-sm text-primary">
      {children}
    </div>
  );
}

/** What the agent just changed in the plan, with a way to see it beside the old words and to go back. */
export function AgentChangeBanner({
  number,
  diff,
  onUndo,
  isUndoing,
  error,
}: {
  diff: PlanDiff;
  error?: null | string;
  isUndoing: boolean;
  number: number;
  onUndo: () => void;
}) {
  const [comparing, setComparing] = useState(false);
  const summary = changeSummary(diff.steps.length);
  const toggleComparing = () => setComparing((was) => !was);
  const compareLabel = comparing ? "Hide" : "Compare";
  return (
    <Stack as="section" gap={3} label="What the agent changed">
      <ChangeBar>
        <span className="flex-1">
          Version {number} ·{" "}
          {summary}
        </span>
        <Button size="sm" variant="outline" onClick={toggleComparing}>
          {compareLabel}
        </Button>
        <Button
          isLoading={isUndoing}
          size="sm"
          variant="outline"
          onClick={onUndo}
        >
          Undo
        </Button>
      </ChangeBar>
      {error && <ErrorText role="alert">{error}</ErrorText>}
      {comparing && <PlanDiffView diff={diff} />}
    </Stack>
  );
}
