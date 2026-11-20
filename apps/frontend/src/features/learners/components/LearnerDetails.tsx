import { useState } from "react";

import { Button } from "@/shared/components/ui/button";

import { useLearnerDetail } from "../hooks/useStudentDetail";
import type { LearnerProfile } from "../types";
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

/** The learner's record, edited in place, and their sign-in. */
export function LearnerDetails({ learner }: { learner: LearnerProfile }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-8">
      {editing ? (
        <LearnerEdit learnerId={learner.student_id} onDone={() => setEditing(false)} />
      ) : (
        <section aria-label="Record" className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-foreground">Record</h2>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              Edit
            </Button>
          </div>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-8 gap-y-3 rounded-lg border p-4 text-sm">
            {recordRows(learner).map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd className="text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <ResetSignIn learnerId={learner.student_id} />
    </div>
  );
}

function LearnerEdit({ learnerId, onDone }: { learnerId: string; onDone: () => void }) {
  const detail = useLearnerDetail(learnerId, onDone);
  return (
    <section aria-label="Edit record" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-foreground">Edit record</h2>
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
      <StudentForm
        form={detail.form}
        onSubmit={detail.submitHandler}
        isBusy={detail.isBusy}
        selectedLearnerId={learnerId}
        formError={detail.formError}
        classOptions={detail.classOptions}
        fieldOptions={detail.fieldOptions}
        tradeSubjects={detail.catalogQuery.data?.trade_subjects ?? []}
        fieldsOfStudy={Object.keys(detail.catalogQuery.data?.fields_of_study ?? {})}
        toggleCoreSubject={detail.toggleCoreSubject}
        selectedCoreSubjects={detail.selectedCoreSubjects}
        subjectSummary={detail.subjectSummary}
        onFieldOfStudyChange={detail.handleFieldOfStudyChange}
      />
    </section>
  );
}
