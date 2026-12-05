import { useState } from "react";

import { Button } from "@/shared/components/ui/button";

import { useLearnerDetail } from "../hooks/useStudentDetail";
import type { LearnerProfile } from "../types";
import { DetailsLayout, LabelledSection, RecordItem, RecordList, SectionHeader, SectionTitle } from "./LearnerParts";
import { ResetSignIn } from "./ResetSignIn";
import { StudentForm } from "./StudentForm";

/** What is on a learner's record, as label and value; an empty value is left out. */
export function recordRows(learner: LearnerProfile): [string, string][] {
  const rows: [string, string | null | undefined][] = [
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
    <LabelledSection label="Edit record" gap={4}>
      <SectionHeader>
        <SectionTitle>Edit record</SectionTitle>
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </SectionHeader>
      <StudentForm
        form={detail.form}
        onSubmit={detail.submitHandler}
        status={{ isBusy: detail.isBusy, selectedLearnerId: learnerId, formError: detail.formError }}
        classOptions={detail.classOptions}
        subjects={{
          fieldOptions: detail.fieldOptions,
          tradeSubjects,
          fieldsOfStudy,
          selectedCoreSubjects: detail.selectedCoreSubjects,
          subjectSummary: detail.subjectSummary,
          toggleCoreSubject: detail.toggleCoreSubject,
          onFieldOfStudyChange: detail.handleFieldOfStudyChange,
        }}
      />
    </LabelledSection>
  );
}

/** The record as label and value, with a button that swaps it for the edit form. */
function LearnerRecord({ learner }: { learner: LearnerProfile }) {
  const [editing, setEditing] = useState(false);
  const startEditing = () => setEditing(true);
  const stopEditing = () => setEditing(false);
  if (editing) return <LearnerEdit learnerId={learner.student_id} onDone={stopEditing} />;
  return (
    <LabelledSection label="Record" gap={4}>
      <SectionHeader>
        <SectionTitle>Record</SectionTitle>
        <Button variant="outline" size="sm" onClick={startEditing}>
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
