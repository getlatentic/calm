import { type ChangeEvent, type FormEvent, type ReactNode, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

import { useSyllabusMutations } from "../hooks/useSyllabusMutations";
import {
  type DayFields,
  type DayForm,
  daySubmission,
  initialDayFields,
  parseDayNumber,
} from "../lib/daySubmission";

function FormFields({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}

function FieldGroup({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

/** What a dialog's save button says: that it is saving, or what saving does. */
function saveLabel(isPending: boolean, idleLabel: string): string {
  return isPending ? "Saving..." : idleLabel;
}

const DAY_SAVE_LABEL = { ADD: "Add Session", EDIT: "Save Changes" } as const;
const DAY_TITLE = { ADD: "Add Session", EDIT: "Edit Session" } as const;

/** A dialog's change handler that closes it when the dialog is dismissed. */
const closeWhenDismissed = (onClose: () => void) => (open: boolean) => {
  if (!open) onClose();
};

const TEXT_FIELD = { type: "text", autoFocus: true } as const;
const REQUIRED_TEXT_FIELD = { ...TEXT_FIELD, required: true } as const;

type EditWeekModalProps = {
  currentTopic: string;
  isOpen: boolean;
  onClose: () => void;
  weekId: string;
}

// Inner component that resets state when key changes
const EditWeekModalContent = ({
  weekId,
  currentTopic,
  updateWeek,
  onClose,
}: {
  currentTopic: string;
  onClose: () => void;
  updateWeek: ReturnType<typeof useSyllabusMutations>["updateWeek"];
  weekId: string;
}) => {
  const [topic, setTopic] = useState(currentTopic);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    updateWeek.mutate({ weekId, payload: { title: topic } }, { onSuccess: onClose });
  };

  return (
    <form id="edit-week-form" onSubmit={submit}>
      <FormFields>
        <FieldGroup>
          <Label htmlFor="edit-week-topic">Topic</Label>
          <Input
            id="edit-week-topic"
            placeholder="e.g. Introduction to Algebra"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            {...TEXT_FIELD}
          />
        </FieldGroup>
      </FormFields>
    </form>
  );
};

export const EditWeekModal = ({
  isOpen,
  onClose,
  weekId,
  currentTopic,
}: EditWeekModalProps) => {
  const { updateWeek } = useSyllabusMutations();
  const label = saveLabel(updateWeek.isPending, "Save Changes");

  return (
    <Dialog open={isOpen} onOpenChange={closeWhenDismissed(onClose)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Week Topic</DialogTitle>
        </DialogHeader>
        <EditWeekModalContent
          key={`${weekId}-${currentTopic}`}
          currentTopic={currentTopic}
          updateWeek={updateWeek}
          weekId={weekId}
          onClose={onClose}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={updateWeek.isPending}
            form="edit-week-form"
            type="submit"
          >
            {label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

type EditDayModalProps = DayForm & {
  isOpen: boolean;
  onClose: () => void;
};

type Mutations = ReturnType<typeof useSyllabusMutations>;

function DayFieldGroups({ fields, onChange }: { fields: DayFields; onChange: (next: DayFields) => void }) {
  return (
    <FormFields>
      <FieldGroup>
        <Label htmlFor="edit-day-subtopic">Subtopic ID</Label>
        <Input
          id="edit-day-subtopic"
          placeholder="e.g. jss1-math-fractions-equivalent-fractions"
          value={fields.subtopicId}
          onChange={(e) => onChange({ ...fields, subtopicId: e.target.value })}
          {...REQUIRED_TEXT_FIELD}
        />
      </FieldGroup>

      <FieldGroup>
        <Label htmlFor="edit-day-sequence">Sequence Number</Label>
        <Input
          className="w-24"
          id="edit-day-sequence"
          type="number"
          value={fields.dayNumber}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange({ ...fields, dayNumber: parseDayNumber(e.target.value) })}
        />
        <p className="text-xs text-muted-foreground">
          Used for ordering within the week.
        </p>
      </FieldGroup>
    </FormFields>
  );
}

// Inner component that resets state when key changes
const EditDayModalContent = ({
  form,
  mutations,
  onClose,
}: {
  form: DayForm;
  mutations: Mutations;
  onClose: () => void;
}) => {
  const [fields, setFields] = useState(() => initialDayFields(form));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const submission = daySubmission(form, fields);
    if (!submission) return;
    if (submission.kind === "add") {
      mutations.addDay.mutate({ weekId: submission.weekId, payload: submission.payload }, { onSuccess: onClose });
    } else {
      mutations.updateDay.mutate({ dayId: submission.dayId, payload: submission.payload }, { onSuccess: onClose });
    }
  };

  return (
    <form id="edit-day-form" onSubmit={submit}>
      <DayFieldGroups fields={fields} onChange={setFields} />
    </form>
  );
};

export const EditDayModal = ({
  isOpen,
  onClose,
  mode,
  weekId,
  day,
}: EditDayModalProps) => {
  const mutations = useSyllabusMutations();
  const isPending = mutations.addDay.isPending || mutations.updateDay.isPending;

  // Create a stable key based on mode and day data
  const contentKey =
    mode === "EDIT" && day
      ? `edit-${day.id}-${day.subtopic_title}`
      : `add-${weekId}`;
  const title = DAY_TITLE[mode];
  const label = saveLabel(isPending, DAY_SAVE_LABEL[mode]);

  return (
    <Dialog open={isOpen} onOpenChange={closeWhenDismissed(onClose)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <EditDayModalContent key={contentKey} form={{ mode, weekId, day }} mutations={mutations} onClose={onClose} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={isPending} form="edit-day-form" type="submit">
            {label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
