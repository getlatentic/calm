import Link from "next/link";
import { StudentTable } from "@/features/students/components/StudentTable";
import { useStudentList } from "@/features/students/hooks/useStudentList";

export function StudentListPage() {
  const {
    filterGrade,
    setFilterGrade,
    filterTrack,
    setFilterTrack,
    filterClassId,
    setFilterClassId,
    studentsQuery,
    classOptions,
    page,
    setPage,
    pageSize,
    total,
  } = useStudentList();

  return (
    <div className="page students p-6 max-w-7xl mx-auto w-full">
      <header className="flex flex-col md:flex-row md:justify-between md:items-start mb-8 animate-fade-up gap-4">
        <div>
          <div className="pill">Phase 3 · Student Profiles</div>
          <h1>Student Library</h1>
          <p className="text-muted-foreground">
            Manage your student roster and personalization settings.
          </p>
        </div>
        <Link href="/teacher/students/new" className="btn btn--primary">
          Create Student
        </Link>
      </header>

      <div className="panel animate-fade-up delay-1 mb-8">
        <div className="field-grid">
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
      </div>

      <div className="animate-fade-up delay-2">
        <StudentTable
          students={studentsQuery.data?.data ?? []}
          isLoading={studentsQuery.isLoading}
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
