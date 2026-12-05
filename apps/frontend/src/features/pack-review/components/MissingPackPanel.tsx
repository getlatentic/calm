import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { isGenerationInFlight, useGenerationStatuses } from "../hooks/useGenerationStatuses";
import { useMissingPacks } from "../hooks/useMissingPacks";
import { awaitingPackTitle, failedBadgeText } from "../lib/missingPackText";
import { StudentPackGenerationStatusRow } from "../types";
import { resolveGenerationBadge } from "./generationBadge";
import { MissingPackHeader, MissingPackLayout, StudentList, StudentRow } from "./MissingPackParts";

/** Render the generation-status badge for a student (generating / failed), if any. */
function StatusBadge({ status }: { status?: StudentPackGenerationStatusRow }) {
  const badge = resolveGenerationBadge(status);
  switch (badge.kind) {
    case "failed":
      return <Badge variant="destructive">{failedBadgeText(badge.category)}</Badge>;
    case "generating":
      return <Badge variant="default">Generating…</Badge>;
    case "none":
      return null;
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
  onRegenerate: (studentId: string) => void;
  /** The student a regeneration is running for, when it is running for one student. */
  regeneratingFor: string | undefined;
  status: StudentPackGenerationStatusRow | undefined;
  student: MissingStudent;
}) {
  const generating = isGenerationInFlight(status?.status);
  const isLoading = generating || regeneratingFor === student.student_id;
  const label = status?.status === "failed" ? "Retry" : "Regenerate";
  return (
    <StudentRow
      action={
        <Button
          disabled={generating}
          isLoading={isLoading}
          size="sm"
          variant="secondary"
          onClick={() => onRegenerate(student.student_id)}
        >
          {label}
        </Button>
      }
      name={student.full_name}
      status={<StatusBadge status={status} />}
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
  const { students, isLoading, refetch, regenerate } = useMissingPacks(planVersionId);
  const { byStudent } = useGenerationStatuses(planVersionId);

  if (isLoading || students.length === 0) {
    return null;
  }
  const title = awaitingPackTitle(students.length);
  const regeneratingFor = regenerate.isPending ? regenerate.variables : undefined;

  return (
    <MissingPackLayout>
      <MissingPackHeader
        actions={
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void refetch();
              }}
            >
              Refresh
            </Button>
            <Button isLoading={regenerate.isPending} size="sm" onClick={() => regenerate.mutate(undefined)}>
              Regenerate all
            </Button>
          </>
        }
        title={title}
      >
        Submitted the exit assessment but have no pack yet — regenerate via the same worker. Each lands as{" "}
        <span className="font-medium">pending</span> for review.
      </MissingPackHeader>

      <StudentList>
        {students.map((student) => (
          <StudentPackRow
            key={student.student_id}
            regeneratingFor={regeneratingFor}
            status={byStudent.get(student.student_id)}
            student={student}
            onRegenerate={regenerate.mutate}
          />
        ))}
      </StudentList>
    </MissingPackLayout>
  );
}
