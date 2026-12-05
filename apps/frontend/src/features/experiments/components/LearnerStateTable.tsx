import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { learnerStateTableRows, ObjectiveStateRow } from "../lib/learnerState";
import { Note, SmallNote } from "./ExperimentText";

/** How one learner stood on each objective: the band it put them in, and why. */
export function LearnerStateTable({
  states,
  objectives,
}: {
  objectives: { id: string; text: string }[];
  states: ObjectiveStateRow[];
}) {
  if (states.length === 0) {
    return <Note>No learner state kept.</Note>;
  }
  const rows = learnerStateTableRows(states, objectives);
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
          {rows.map((row) => (
            <TableRow key={row.objectiveId}>
              <TableCell className="align-top font-medium whitespace-normal text-foreground">{row.objective}</TableCell>
              <TableCell className="capitalize">{row.band}</TableCell>
              <TableCell className="text-muted-foreground">
                {row.evidence}
                {row.misconception && <SmallNote>{row.misconception}</SmallNote>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
