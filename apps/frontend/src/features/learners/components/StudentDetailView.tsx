import { buttonClass } from "@/shared/components/ui/Button";

import { useLearnerResults } from "../hooks/useLearnerResults";
import { LearnerProfile } from "../types";
import { LearnerResultsView } from "./LearnerResultsView";

type StudentDetailViewProps = {
  student: LearnerProfile;
  onEdit: () => void;
};

/** A learner: how they are doing in this class, then their profile. */
export function StudentDetailView({ student, onEdit }: StudentDetailViewProps) {
  const results = useLearnerResults(student.student_id);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-(--ink)">{student.full_name}</h1>
          <p className="text-xs text-(--ink-2)">{student.class_name ?? student.grade}</p>
        </div>
        <button type="button" className={buttonClass({ variant: "secondary", size: "sm" })} onClick={onEdit}>
          Edit details
        </button>
      </header>

      {results.data ? <LearnerResultsView results={results.data} /> : null}
      {results.isError ? (
        <p className="text-sm text-(--ink-2)">Results are not available for this learner in this class.</p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)">Profile</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4">
          <DetailItem label="Grade" value={student.grade} />
          <DetailItem label="Track" value={student.track} />
          <DetailItem label="Field of study" value={student.field_of_study} />
          <DetailItem label="Trade subject" value={student.trade_subject} />
          <DetailItem label="Field core subjects" value={student.field_core_subjects?.join(", ")} />
          <DetailItem label="Language level" value={student.language_level} />
          <DetailItem label="Pace preference" value={student.pace_preference} />
          <DetailItem
            label="Time budget"
            value={student.time_budget_minutes ? `${student.time_budget_minutes} minutes` : null}
          />
        </dl>
      </section>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-(--ink-2)">{label}</dt>
      <dd className={`text-sm ${value ? "text-(--ink)" : "text-(--faint)"}`}>{value || "Not set"}</dd>
    </div>
  );
}
