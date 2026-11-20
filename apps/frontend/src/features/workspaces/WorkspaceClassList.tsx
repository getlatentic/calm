import { errorDetail } from "@/shared/api/errors";
import { buttonVariants } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { Link } from "@/shared/router";

import type { ClassSubject, Member, WorkspaceClass } from "./api";
import { useWorkspaceTeaching } from "./useWorkspaces";

const SETUP_PATH = "/app/setup";

type Assign = ReturnType<typeof useWorkspaceTeaching>["assign"];

function SubjectTeachers({
  classroom,
  subject,
  members,
  assign,
}: {
  classroom: WorkspaceClass;
  subject: ClassSubject;
  members: Member[];
  assign: Assign;
}) {
  const teaching = new Set(subject.teachers.map((teacher) => teacher.user_id));
  return (
    <li className="flex flex-col gap-1.5 py-2">
      <span className="text-sm text-foreground">{subject.name}</span>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {members.map((member) => {
          const id = `${classroom.class_id}-${subject.course_id}-${member.user_id}`;
          return (
            <span key={member.user_id} className="flex items-center gap-1.5">
              <Checkbox
                id={id}
                checked={teaching.has(member.user_id)}
                disabled={assign.isPending}
                onCheckedChange={(teaches) =>
                  assign.mutate({
                    classId: classroom.class_id,
                    courseId: subject.course_id,
                    userId: member.user_id,
                    teaches,
                  })
                }
              />
              <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
                {member.name || member.email}
              </Label>
            </span>
          );
        })}
      </div>
    </li>
  );
}

function ReadOnlyTeachers({ subject }: { subject: ClassSubject }) {
  const names = subject.teachers.map((teacher) => teacher.name).join(", ");
  return (
    <li className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-sm text-foreground">{subject.name}</span>
      <span className="truncate text-xs text-muted-foreground">{names || "No teacher yet"}</span>
    </li>
  );
}

/** A workspace's classes; its owner ticks which members teach each subject. */
export function WorkspaceClassList({ workspaceId, members }: { workspaceId: string; members: Member[] }) {
  const { teaching, assign } = useWorkspaceTeaching(workspaceId);
  if (!teaching) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-xs font-semibold text-muted-foreground">Classes</h4>
        {teaching.can_change ? (
          <Link href={SETUP_PATH} className={buttonVariants({ variant: "link", size: "sm" })}>
            Set up a class or subject
          </Link>
        ) : null}
      </div>
      {teaching.classes.length === 0 ? <p className="text-xs text-muted-foreground">No class yet.</p> : null}
      {teaching.classes.map((classroom) => (
        <section key={classroom.class_id} aria-label={classroom.name} className="flex flex-col">
          <h5 className="text-xs font-semibold text-foreground">{classroom.name}</h5>
          <ul className="flex flex-col divide-y divide-border">
            {classroom.subjects.map((subject) =>
              teaching.can_change ? (
                <SubjectTeachers
                  key={subject.course_id}
                  classroom={classroom}
                  subject={subject}
                  members={members}
                  assign={assign}
                />
              ) : (
                <ReadOnlyTeachers key={subject.course_id} subject={subject} />
              ),
            )}
          </ul>
        </section>
      ))}
      {assign.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {errorDetail(assign.error, "The teacher could not be changed.")}
        </p>
      ) : null}
    </div>
  );
}
