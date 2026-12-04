import { useState } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { Link } from "@/shared/router";

import type { ClassSubject, Member, WorkspaceClass } from "./api";
import { ClassTerm } from "./ClassTerm";
import { RenameClass } from "./RenameClass";
import { useWorkspaceTeaching } from "./useWorkspaces";

const SETUP_PATH = "/app/setup";

type Assign = ReturnType<typeof useWorkspaceTeaching>["assign"];
type Rename = ReturnType<typeof useWorkspaceTeaching>["rename"];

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
    <li className="flex flex-col gap-2 px-4 py-3">
      <span className="text-sm text-foreground">{subject.subject}</span>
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
              <Label htmlFor={id} className="font-normal text-muted-foreground">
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
    <li className="flex items-baseline justify-between gap-3 px-4 py-3">
      <span className="text-sm text-foreground">{subject.subject}</span>
      <span className="truncate text-sm text-muted-foreground">{names || "No teacher yet"}</span>
    </li>
  );
}

/** One class: its name and grade, the term open, and each subject with who teaches it. */
function ClassCard({
  classroom,
  members,
  canChange,
  assign,
  rename,
}: {
  classroom: WorkspaceClass;
  members: Member[];
  canChange: boolean;
  assign: Assign;
  rename: Rename;
}) {
  const [renaming, setRenaming] = useState(false);
  return (
    <Card as="section" aria-label={classroom.name} data-testid="class-card">
      <CardHeader>
        <CardTitle>{classroom.name}</CardTitle>
        <CardDescription>Grade {classroom.grade}</CardDescription>
        {canChange && !renaming ? (
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => setRenaming(true)} data-testid="class-rename">
              Rename
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {renaming ? <RenameClass classroom={classroom} rename={rename} onDone={() => setRenaming(false)} /> : null}
        <ClassTerm classId={classroom.class_id} />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Subjects</span>
          <ul className="flex flex-col divide-y rounded-lg border">
            {classroom.subjects.map((subject) =>
              canChange ? (
                <SubjectTeachers key={subject.course_id} classroom={classroom} subject={subject} members={members} assign={assign} />
              ) : (
                <ReadOnlyTeachers key={subject.course_id} subject={subject} />
              ),
            )}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

/** A workspace's classes; its owner renames them, ticks who teaches each subject, and adds classes. */
export function WorkspaceClassList({ workspaceId, members }: { workspaceId: string; members: Member[] }) {
  const { teaching, isError, assign, rename } = useWorkspaceTeaching(workspaceId);
  if (!teaching) {
    return isError ? (
      <p role="alert" className="text-sm text-destructive">
        The classes did not load. Refresh to try again.
      </p>
    ) : null;
  }
  return (
    <div className="flex flex-col gap-4">
      {teaching.classes.length === 0 ? <p className="text-sm text-muted-foreground">No class yet.</p> : null}
      {teaching.classes.map((classroom) => (
        <ClassCard
          key={classroom.class_id}
          classroom={classroom}
          members={members}
          canChange={teaching.can_change}
          assign={assign}
          rename={rename}
        />
      ))}
      {assign.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorDetail(assign.error, "The teacher could not be changed.")}
        </p>
      ) : null}
      {teaching.can_change ? (
        <Card size="sm">
          <CardHeader>
            <CardTitle>Teach another class</CardTitle>
            <CardDescription>Another arm, such as JSS1 Blue, or another subject. Each class has its own learners.</CardDescription>
            <CardAction>
              <Link href={SETUP_PATH} className={buttonVariants({ variant: "outline", size: "sm" })}>
                Add a class
              </Link>
            </CardAction>
          </CardHeader>
        </Card>
      ) : null}
    </div>
  );
}
