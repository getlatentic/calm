import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import {
  useGenerationStatuses,
  isGenerationInFlight,
} from "../hooks/useGenerationStatuses";
import { useMissingPacks } from "../hooks/useMissingPacks";
import { MissingPackHeader, MissingPackLayout, StudentList, StudentRow } from "./MissingPackParts";
import { StudentPackGenerationStatusRow } from "../types";
import { assertNever } from "@/shared/lib/assertNever";
import { resolveGenerationBadge } from "./generationBadge";
import { awaitingPackTitle, failedBadgeText } from "../lib/missingPackText";

/** Render the generation-status badge for a student (generating / failed), if any. */
function StatusBadge({ status }: { status?: StudentPackGenerationStatusRow }) {
  const badge = resolveGenerationBadge(status);
  switch (badge.kind) {
    case "none":
      return null;
    case "generating":
      return <Badge variant="default">Generating…</Badge>;
    case "failed":
      return <Badge variant="destructive">{failedBadgeText(badge.category)}</Badge>;
    default:
      return assertNever(badge);
  }
}

type MissingStudent = ReturnType<typeof useMissingPacks>["students"][number];

/** One student with no pack: their generation status, and the button that makes the pack again. */
function StudentPackRow({
  student,
  status,
  regeneratingFor,
  onRegenerate,
}: {
  student: MissingStudent;
  status: StudentPackGenerationStatusRow | undefined;
  /** The student a regeneration is running for, when it is running for one student. */
  regeneratingFor: string | undefined;
  onRegenerate: (studentId: string) => void;
}) {
  const generating = isGenerationInFlight(status?.status);
  const isLoading = generating || regeneratingFor === student.student_id;
  const label = status?.status === "failed" ? "Retry" : "Regenerate";
  return (
    <StudentRow
      name={student.full_name}
      status={<StatusBadge status={status} />}
      action={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onRegenerate(student.student_id)}
          disabled={generating}
          isLoading={isLoading}
        >
          {label}
        </Button>
      }
    />
  );
}

/**
 * For one lesson (plan version), lists students who submitted the exit assessment
 * but have no pack yet — generation pending or failed — and lets the teacher
 * regenerate one student or all of them via the same worker that runs on submit.
 * Each student's current generation status (generating… / failed) is shown so the
 * teacher knows whether to wait or retry. Shows nothing when no student is awaiting
 * a pack. (The status row falls back to the failure reason when a generation failed.)
 */
export function MissingPackPanel({ planVersionId }: { planVersionId: string }) {
  const { students, isLoading, refetch, regenerate } =
    useMissingPacks(planVersionId);
  const { byStudent } = useGenerationStatuses(planVersionId);

  if (isLoading || students.length === 0) return null;
  const title = awaitingPackTitle(students.length);
  const regeneratingFor = regenerate.isPending ? regenerate.variables : undefined;

  return (
    <MissingPackLayout>
      <MissingPackHeader
        title={title}
        actions={
          <>
            <Button size="sm" variant="ghost" onClick={() => refetch()}>
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => regenerate.mutate(undefined)}
              isLoading={regenerate.isPending}
            >
              Regenerate all
            </Button>
          </>
        }
      >
        Submitted the exit assessment but have no pack yet — regenerate via the same worker. Each
        lands as <span className="font-medium">pending</span> for review.
      </MissingPackHeader>

      <StudentList>
        {students.map((student) => (
          <StudentPackRow
            key={student.student_id}
            student={student}
            status={byStudent.get(student.student_id)}
            regeneratingFor={regeneratingFor}
            onRegenerate={regenerate.mutate}
          />
        ))}
      </StudentList>
    </MissingPackLayout>
  );
}
