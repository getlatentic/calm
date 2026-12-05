import { useState } from "react";

import { Button } from "@/shared/components/ui/button";

import type { LearnerProfile } from "../types";

import { useLearnerDetail } from "../hooks/useStudentDetail";
import { DetailsLayout, LabelledSection, RecordItem, RecordList, SectionHeader, SectionTitle } from "./LearnerParts";
import { ResetSignIn } from "./ResetSignIn";
import { StudentForm } from "./StudentForm";

/** What is on a learner's record, as label and value; an empty value is left out. */
function recordRows(learner: LearnerProfile): [string, string][] {
  const rows: [string, null | string | undefined][] = [
    ["Student ID", learner.sign_in_id ?? "No sign-in"],
    ["Class", learner.class_name],
    ["Year", learner.grade],
    ["Track", learner.track],
    ["Field of study", learner.field_of_study],
    ["Core subjects", learner.field_core_subjects?.join(", ")],
    ["Trade subject", learner.trade_subject],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

function LearnerEdit({ learnerId, onDone }: { learnerId: string; onDone: () => void }) {
  const detail = useLearnerDetail(learnerId, onDone);
  const catalog = detail.catalogQuery.data;
  const tradeSubjects = catalog?.trade_subjects ?? [];
  const fieldsOfStudy = Object.keys(catalog?.fields_of_study ?? {});
  return (
    <LabelledSection gap={4} label="Edit record">
      <SectionHeader>
        <SectionTitle>Edit record</SectionTitle>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </SectionHeader>
      <StudentForm
        classOptions={detail.classOptions}
        form={detail.form}
        status={{ isBusy: detail.isBusy, selectedLearnerId: learnerId, formError: detail.formError }}
        subjects={{
          fieldOptions: detail.fieldOptions,
          tradeSubjects,
          fieldsOfStudy,
          selectedCoreSubjects: detail.selectedCoreSubjects,
          subjectSummary: detail.subjectSummary,
          toggleCoreSubject: detail.toggleCoreSubject,
          onFieldOfStudyChange: detail.handleFieldOfStudyChange,
        }}
        onSubmit={detail.submitHandler}
      />
    </LabelledSection>
  );
}

/** The record as label and value, with a button that swaps it for the edit form. */
function LearnerRecord({ learner }: { learner: LearnerProfile }) {
  const [editing, setEditing] = useState(false);
  const startEditing = () => setEditing(true);
  const stopEditing = () => setEditing(false);
  if (editing) {
    return <LearnerEdit learnerId={learner.student_id} onDone={stopEditing} />;
  }
  return (
    <LabelledSection gap={4} label="Record">
      <SectionHeader>
        <SectionTitle>Record</SectionTitle>
        <Button size="sm" variant="outline" onClick={startEditing}>
          Edit
        </Button>
      </SectionHeader>
      <RecordList>
        {recordRows(learner).map(([term, value]) => (
          <RecordItem key={term} term={term}>
            {value}
          </RecordItem>
        ))}
      </RecordList>
    </LabelledSection>
  );
}

/** The learner's record, edited in place, and their sign-in. */
export function LearnerDetails({ learner }: { learner: LearnerProfile }) {
  return (
    <DetailsLayout>
      <LearnerRecord learner={learner} />
      <ResetSignIn learnerId={learner.student_id} />
    </DetailsLayout>
  );
}
