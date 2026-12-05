import { useMemo, useState } from "react";

import { OptionSelect } from "@/shared/components/ui/option-select";

import type {
  AuditAssignmentSlot,
  H1AssignmentSlot,
  H2AssignmentSlot,
  RaterOption,
} from "../types";

import { useAssignAudit, useAssignH1, useAssignH2 } from "../hooks/useRaterAssignments";
import {
  auditCount,
  isAtCapacity,
  isAuditRoleFull,
  learnerName,
  lessonHeading,
  parseAuditRole,
  ratersCount,
} from "../lib/slotView";
import {
  AssignmentSection,
  CountedSection,
  Description,
  InlineCode,
  SlotActions,
  SlotCaption,
  SlotCard,
  SlotCode,
  SlotHeader,
  SlotList,
  SlotName,
  SlotRaters,
  SlotTitle,
} from "./AssignmentParts";
import { RaterChips } from "./RaterChips";
import { availableRaters, RATER_SELECT_CLASS, RaterPicker } from "./RaterPicker";

type AuditRole = "adjudicator" | "rater";

const AUDIT_ROLE_OPTIONS = [
  { value: "rater", label: "As rater" },
  { value: "adjudicator", label: "As adjudicator" },
];

function H1SlotSection({
  experimentId,
  slot,
  raters,
}: {
  experimentId: string;
  raters: RaterOption[];
  slot: H1AssignmentSlot;
}) {
  const assign = useAssignH1(experimentId);
  const atCapacity = isAtCapacity(slot);
  const assignTo = (raterId: string) =>
    assign.mutate({ raterId, lessonPeriodId: slot.lesson_period_id });

  return (
    <CountedSection count={ratersCount(slot)} title={lessonHeading(slot.lesson_title)}>
      <RaterChips raters={slot.raters} />
      <RaterPicker
        disabled={atCapacity}
        options={availableRaters(raters, slot.raters)}
        pending={assign.isPending}
        onAssign={assignTo}
      />
    </CountedSection>
  );
}

export function H1Section({
  experimentId,
  slot,
  raters,
}: {
  experimentId: string;
  raters: RaterOption[];
  slot: H1AssignmentSlot | null;
}) {
  if (slot === null) {
    return (
      <AssignmentSection title="H1 · Lesson">
        <Description>
          No lesson is bound to this experiment yet — assign one from the
          experiment detail page first.
        </Description>
      </AssignmentSection>
    );
  }
  return <H1SlotSection experimentId={experimentId} raters={raters} slot={slot} />;
}

function H2SlotCard({
  experimentId,
  slot,
  raters,
}: {
  experimentId: string;
  raters: RaterOption[];
  slot: H2AssignmentSlot;
}) {
  const assign = useAssignH2(experimentId);
  const name = learnerName(slot);
  const showsStudentId = Boolean(slot.student_full_name);
  const atCapacity = isAtCapacity(slot);
  const assignTo = (raterId: string) => assign.mutate({ raterId, focalCaseId: slot.focal_case_id });
  return (
    <SlotCard>
      <SlotHeader count={ratersCount(slot)}>
        <SlotTitle>
          <SlotName>{name}</SlotName>
          <SlotCaption>
            {slot.focal_case_type}
            {showsStudentId && <InlineCode>· {slot.student_id}</InlineCode>}
          </SlotCaption>
        </SlotTitle>
      </SlotHeader>
      <SlotRaters>
        <RaterChips raters={slot.raters} />
      </SlotRaters>
      <SlotActions>
        <RaterPicker
          disabled={atCapacity}
          options={availableRaters(raters, slot.raters)}
          pending={assign.isPending}
          onAssign={assignTo}
        />
      </SlotActions>
    </SlotCard>
  );
}

export function H2Section({
  experimentId,
  slots,
  raters,
}: {
  experimentId: string;
  raters: RaterOption[];
  slots: H2AssignmentSlot[];
}) {
  if (slots.length === 0) {
    return (
      <AssignmentSection title="H2 · Focal cases">
        <Description>
          No focal learners selected yet. Pick them on the experiment detail page
          and they&apos;ll appear here.
        </Description>
      </AssignmentSection>
    );
  }
  return (
    <AssignmentSection title="H2 · Focal cases">
      <SlotList>
        {slots.map((slot) => (
          <H2SlotCard key={slot.focal_case_id} experimentId={experimentId} raters={raters} slot={slot} />
        ))}
      </SlotList>
    </AssignmentSection>
  );
}

function AuditRoleSelect({
  role,
  onRole,
}: {
  onRole: (role: AuditRole) => void;
  role: AuditRole;
}) {
  return (
    <OptionSelect
      aria-label="Assign as"
      className={RATER_SELECT_CLASS}
      options={AUDIT_ROLE_OPTIONS}
      value={role}
      onValueChange={(next) => onRole(parseAuditRole(next))}
    />
  );
}

function AuditSlotCard({
  experimentId,
  slot,
  index,
  raters,
}: {
  experimentId: string;
  index: number;
  raters: RaterOption[];
  slot: AuditAssignmentSlot;
}) {
  const assign = useAssignAudit(experimentId);
  const [role, setRole] = useState<AuditRole>("rater");
  const taken = useMemo(
    () => [...slot.raters, ...slot.adjudicators],
    [slot.raters, slot.adjudicators]
  );
  const itemNumber = index + 1;
  const targetFull = isAuditRoleFull(slot, role);
  const assignTo = (raterId: string) =>
    assign.mutate({ auditItemId: slot.audit_item_id, raterId, isAdjudicator: role === "adjudicator" });
  return (
    <SlotCard>
      <SlotHeader count={auditCount(slot)}>
        <SlotTitle>
          <SlotName>Audit item #{itemNumber}</SlotName>
          <SlotCode>{slot.audit_item_id}</SlotCode>
        </SlotTitle>
      </SlotHeader>
      <SlotRaters stacked>
        <RaterChips raters={slot.raters} />
        <RaterChips raters={slot.adjudicators} />
      </SlotRaters>
      <SlotActions inline>
        <AuditRoleSelect role={role} onRole={setRole} />
        <RaterPicker
          disabled={targetFull}
          options={availableRaters(raters, taken)}
          pending={assign.isPending}
          onAssign={assignTo}
        />
      </SlotActions>
    </SlotCard>
  );
}

export function AuditSection({
  experimentId,
  slots,
  raters,
}: {
  experimentId: string;
  raters: RaterOption[];
  slots: AuditAssignmentSlot[];
}) {
  if (slots.length === 0) {
    return (
      <AssignmentSection title="Audit · Source items">
        <Description>No source-audit items have been generated for this experiment yet.</Description>
      </AssignmentSection>
    );
  }
  return (
    <AssignmentSection title="Audit · Source items">
      <SlotList>
        {slots.map((slot, index) => (
          <AuditSlotCard
            key={slot.audit_item_id}
            experimentId={experimentId}
            index={index}
            raters={raters}
            slot={slot}
          />
        ))}
      </SlotList>
    </AssignmentSection>
  );
}
