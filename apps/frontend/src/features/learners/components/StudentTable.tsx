import Link from "next/link";
import { LearnerProfile } from "../types";

type StudentTableProps = {
  students: LearnerProfile[];
  isLoading: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (newPage: number) => void;
};

export function StudentTable({
  students,
  isLoading,
  page,
  pageSize,
  total,
  onPageChange,
}: StudentTableProps) {
  const totalPages = Math.ceil(total / pageSize);

  if (isLoading && !students.length) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Loading learners...
      </div>
    );
  }

  if (!students.length) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No learners found. Try adjusting filters or create a new learner.
      </div>
    );
  }

  return (
    <div className="w-full bg-surface border border-line rounded-lg overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-surface-soft text-ink-light border-b border-line">
            <tr>
              <th className="px-6 py-4 font-medium">ID</th>
              <th className="px-6 py-4 font-medium">Name</th>
              <th className="px-6 py-4 font-medium">Grade</th>
              <th className="px-6 py-4 font-medium">Track</th>
              <th className="px-6 py-4 font-medium">Class</th>
              <th className="px-6 py-4 font-medium">Field</th>
              <th className="px-6 py-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {students.map((student) => (
              <tr
                key={student.student_id}
                className="hover:bg-surface-soft/50 transition-colors"
              >
                <td className="px-6 py-4 font-mono text-xs text-muted-foreground">
                  {student.student_id}
                </td>
                <td className="px-6 py-4 font-medium text-ink">
                  {student.full_name}
                </td>
                <td className="px-6 py-4 text-ink-light">{student.grade}</td>
                <td className="px-6 py-4 text-ink-light">{student.track}</td>
                <td className="px-6 py-4 text-ink-light">
                  {student.class_name ??
                    (student.class_id ? `Class ${student.class_id}` : "-")}
                </td>
                <td className="px-6 py-4 text-ink-light">
                  {student.field_of_study ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                      {student.field_of_study}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  <Link
                    href={`/teacher/learners/${student.student_id}`}
                    className="btn btn--sm btn--ghost"
                  >
                    View / Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-4 border-t border-line bg-surface-soft/30">
          <div className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1} to{" "}
            {Math.min(page * pageSize, total)} of {total} learners
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page === 1}
              className="btn btn--sm btn--ghost"
            >
              Previous
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, _i) => {
                // Logic to show window around current page could be complex
                // Simple logic: just show 1..5 or generic simplified
                // For now, let's just show current page number and simple Prev/Next
                return null;
              })}
              <span className="text-sm font-medium px-2">
                Page {page} of {totalPages}
              </span>
            </div>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page === totalPages}
              className="btn btn--sm btn--ghost"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
