

import { ObjectiveStateRow } from "../lib/learnerState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

/** How one learner stood on each objective: the band it put them in, and why. */
export function LearnerStateTable({
  states,
  objectives,
}: {
  states: ObjectiveStateRow[];
  objectives: { id: string; text: string }[];
}) {
  if (states.length === 0) return <p className="text-sm text-muted-foreground">No learner state kept.</p>;
  const text = new Map(objectives.map((objective) => [objective.id, objective.text]));
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-1/2">Objective</TableHead>
            <TableHead>Band</TableHead>
            <TableHead>Evidence</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {states.map((state) => (
            <TableRow key={state.objectiveId}>
              <TableCell className="align-top font-medium whitespace-normal text-foreground">{text.get(state.objectiveId) ?? state.objectiveId}</TableCell>
              <TableCell className="capitalize">{state.band ?? "—"}</TableCell>
              <TableCell className="text-muted-foreground">
                {state.mastery ?? "—"}
                {state.misconception ? (
                  <p className="text-xs text-muted-foreground">{state.misconception}</p>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
