import { Badge } from "@/shared/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Input } from "@/shared/components/ui/input";
import { Row, Stack } from "@/shared/components/ui/Layout";
import { Textarea } from "@/shared/components/ui/textarea";

import type { Step } from "./editorTypes";

import { type ActivityRow, activityRowsOf, minutesFromInput } from "../lib/stepActivities";
import { FieldLabel } from "./ManualFields";
import { StepBox, WhoDoes } from "./StepParts";

/** A step being edited, with its number for the teacher and whether it was edited. */
export type StepFields = { isEdited: boolean; number: number; step: Step };

/** One party's activities as fields; nothing when that party does none. */
function ActivityColumn({
  title,
  rows,
  onActivity,
}: {
  onActivity: (activityIndex: number, what: string) => void;
  rows: ActivityRow[];
  title: string;
}) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <Stack gap={2}>
      <FieldLabel>{title}</FieldLabel>
      {rows.map(({ activity, index, label }) => (
        <Textarea
          key={index}
          aria-label={label}
          rows={2}
          value={activity.what}
          onChange={(event) => onActivity(index, event.target.value)}
        />
      ))}
    </Stack>
  );
}

const MINUTES_FIELD = { type: "number", min: 1, className: "w-20 shrink-0" } as const;

/** The step's number, title and minutes, and a mark when the teacher has edited it. */
function StepHeading({ row, onChange }: { onChange: (change: Partial<Step>) => void; row: StepFields }) {
  const { step, number, isEdited } = row;
  const minutesValue = step.estimated_minutes ?? "";
  return (
    <Row gap={2}>
      <span className="text-xs text-muted-foreground/70">{number}</span>
      <Input
        aria-label={`Step ${number} title`}
        className="min-w-0 flex-1"
        placeholder="Step title"
        value={step.title}
        onChange={(event) => onChange({ title: event.target.value })}
      />
      <Input
        {...MINUTES_FIELD}
        aria-label={`Step ${number} minutes`}
        value={minutesValue}
        onChange={(event) => onChange({ estimated_minutes: minutesFromInput(event.target.value) })}
      />
      {isEdited && <Badge variant="outline">Edited</Badge>}
    </Row>
  );
}

/** A step the server sent may carry its material in blocks and have no content text. */
const contentOf = (step: { content?: string }): string => step.content ?? "";

function StepContent({ row, onChange }: { onChange: (change: Partial<Step>) => void; row: StepFields }) {
  const contentValue = contentOf(row.step);
  return (
    <Collapsible>
      <CollapsibleTrigger className="cursor-pointer text-left text-xs text-muted-foreground">
        Lesson content for this step
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Textarea
          aria-label={`Step ${row.number} content`}
          className="mt-2"
          rows={3}
          value={contentValue}
          onChange={(event) => onChange({ content: event.target.value })}
        />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** One step as fields: its title and minutes, what the teacher and the students do, its content. */
export function StepEditor({
  row,
  onChange,
  onActivity,
}: {
  onActivity: (activityIndex: number, what: string) => void;
  onChange: (change: Partial<Step>) => void;
  row: StepFields;
}) {
  const activities = row.step.activities ?? [];
  const hasActivities = activities.length > 0;
  const teacherRows = activityRowsOf(activities, "teacher", "Teacher does");
  const studentRows = activityRowsOf(activities, "student", "Students do");
  return (
    <StepBox>
      <StepHeading row={row} onChange={onChange} />
      {hasActivities && (
        <WhoDoes>
          <ActivityColumn rows={teacherRows} title="Teacher does" onActivity={onActivity} />
          <ActivityColumn rows={studentRows} title="Students do" onActivity={onActivity} />
        </WhoDoes>
      )}
      <StepContent row={row} onChange={onChange} />
    </StepBox>
  );
}
