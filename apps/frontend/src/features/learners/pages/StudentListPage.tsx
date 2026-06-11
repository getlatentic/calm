import { Link } from "@/shared/router";
import { StudentTable } from "@/features/learners/components/StudentTable";
import { useLearnerList } from "@/features/learners/hooks/useStudentList";

export function LearnerListPage() {
  const {
    filterGrade,
    setFilterGrade,
    filterTrack,
    setFilterTrack,
    filterClassId,
    setFilterClassId,
    learnersQuery,
    classOptions,
    page,
    setPage,
    pageSize,
    total,
  } = useLearnerList();

  return (
    <div className="page students p-6 max-w-7xl mx-auto w-full">
      <header className="flex flex-col md:flex-row md:justify-between md:items-start mb-8 animate-fade-up gap-4">
        <div>
          <div className="pill">Phase 3 · Learner Profiles</div>
          <h1>Learner Library</h1>
          <p className="text-muted-foreground">
            Manage your learner roster and personalization settings.
          </p>
        </div>
        <Link href="/research/teacher/learners/new" className="btn btn--primary">
          Create Learner
        </Link>
      </header>

      <div className="panel animate-fade-up delay-1 mb-8">
        <div className="field-grid">
          <div className="field">
            <label>Class</label>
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
      </div>

      <div className="animate-fade-up delay-2">
        <StudentTable
          students={learnersQuery.data?.data ?? []}
          isLoading={learnersQuery.isLoading}
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
