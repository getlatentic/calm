import { LearnerProfile } from "../types";

type StudentLibraryProps = {
  filterGrade: string;
  setFilterGrade: (val: string) => void;
  filterTrack: string;
  setFilterTrack: (val: string) => void;
  filterClassId: string;
  setFilterClassId: (val: string) => void;
  classOptions: { value: string; label: string }[];
  studentsData?: LearnerProfile[];
  loading: boolean;
  error: boolean;
  selectedLearnerId: string | null;
  onSelect: (student: LearnerProfile) => void;
  onNew: () => void;
};

export function StudentLibrary({
  filterGrade,
  setFilterGrade,
  filterTrack,
  setFilterTrack,
  filterClassId,
  setFilterClassId,
  classOptions,
  studentsData,
  loading,
  error,
  selectedLearnerId,
  onSelect,
  onNew,
}: StudentLibraryProps) {
  return (
    <div className="panel animate-fade-up delay-1 h-full flex flex-col">
      <div className="panel__title shrink-0">
        <h2>Learner Library</h2>
        <span>
          Browse and filter learner profiles by grade, track, or class.
        </span>
      </div>

      <div className="field-grid shrink-0">
        <div className="field">
          <label>Grade</label>
          <input
            value={filterGrade}
            onChange={(e) => setFilterGrade(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Track</label>
          <input
            value={filterTrack}
            onChange={(e) => setFilterTrack(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Class</label>
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
          >
            <option value="">All classes</option>
            {classOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="button"
        className="btn btn--ghost w-full my-4 shrink-0"
        onClick={onNew}
      >
        New learner
      </button>

      <div className="flex-1 overflow-y-auto min-h-0">
        {loading && <p className="hint">Loading learners…</p>}
        {error && (
          <p className="hint error">Failed to load learner profiles.</p>
        )}

        <div className="library-list space-y-2">
          {studentsData?.map((student) => (
            <article
              key={student.student_id}
              className={`library-row student-row ${
                student.student_id === selectedLearnerId ? "active" : ""
              }`}
              onClick={() => onSelect(student)}
            >
              <div>
                <h4>{student.full_name}</h4>
                <p className="hint">{student.student_id}</p>
              </div>
              <div className="library-status">
                <div className="status-pill approved">
                  {student.field_of_study ?? "Unassigned"}
                </div>
                <p className="meta-note">
                  {student.class_name ??
                    (student.class_id
                      ? `Class ${student.class_id}`
                      : "No class")}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
