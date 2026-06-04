import { LearnerProfile } from "../types";

type StudentDetailViewProps = {
  student: LearnerProfile;
  onEdit: () => void;
};

export function StudentDetailView({ student, onEdit }: StudentDetailViewProps) {
  return (
    <div className="panel animate-fade-up h-full flex flex-col max-w-5xl mx-auto">
      <div className="panel__title flex justify-between items-start shrink-0 border-b border-line pb-6 mb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-2xl font-bold tracking-tight text-ink">
              {student.full_name}
            </h2>
            <span className="pill pill--sm bg-(--sunken) text-(--ink-2) font-mono">
              {student.student_id}
            </span>
          </div>
          <p className="text-muted-foreground">
            View learner profile and personalization settings.
          </p>
        </div>
        <button className="btn btn--primary" onClick={onEdit}>
          Edit Learner
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-1 space-y-8">
        {/* Section: Academic Classification */}
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-(--ink-2) mb-4 border-l-2 border-(--accent) pl-3">
            Academic Classification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <DetailItem label="Grade" value={student.grade} />
            <DetailItem label="Track" value={student.track} />
            <DetailItem
              label="Class"
              value={
                student.class_name ??
                (student.class_id ? `Class ${student.class_id}` : "-")
              }
            />
          </div>
        </section>

        <hr className="border-line/50" />

        {/* Section: Subject Selection */}
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-(--ink-2) mb-4 border-l-2 border-(--accent) pl-3">
            Subject Selection
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <DetailItem
              label="Field of Study"
              value={student.field_of_study}
              emptyLabel="Unassigned"
              highlight={!!student.field_of_study}
            />
            <DetailItem label="Trade Subject" value={student.trade_subject} />
            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
                Field Core Subjects
              </label>
              <div className="flex flex-wrap gap-2">
                {student.field_core_subjects &&
                student.field_core_subjects.length > 0 ? (
                  student.field_core_subjects.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center px-2 py-1 rounded bg-(--sunken) text-ink text-xs font-medium border border-line"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">-</span>
                )}
              </div>
            </div>
          </div>
        </section>

        <hr className="border-line/50" />

        {/* Section: Personalization */}
        <section>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-(--ink-2) mb-4 border-l-2 border-(--accent) pl-3">
            Learning Personalization
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <DetailItem
              label="Language Level"
              value={student.language_level}
              emptyLabel="Default"
              capitalize
            />
            <DetailItem
              label="Pace Preference"
              value={student.pace_preference}
              emptyLabel="Standard"
              capitalize
            />
            <DetailItem
              label="Time Budget"
              value={
                student.time_budget_minutes
                  ? `${student.time_budget_minutes} minutes`
                  : null
              }
              emptyLabel="-"
            />
          </div>
        </section>
      </div>
    </div>
  );
}

// Helper Component for consistent items
function DetailItem({
  label,
  value,
  emptyLabel = "-",
  capitalize = false,
  highlight = false,
}: {
  label: string;
  value?: string | null | number;
  emptyLabel?: string;
  capitalize?: boolean;
  highlight?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
        {label}
      </dt>
      <dd
        className={`text-sm font-medium ${
          !value ? "text-muted-foreground" : "text-ink"
        } ${capitalize ? "capitalize" : ""} ${
          highlight
            ? "inline-block px-2 py-0.5 rounded-none bg-(--accent)/10 text-(--accent)"
            : ""
        }`}
      >
        {value || emptyLabel}
      </dd>
    </div>
  );
}
