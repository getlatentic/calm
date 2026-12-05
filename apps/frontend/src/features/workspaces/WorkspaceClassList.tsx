import { useState } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { Label } from "@/shared/components/ui/label";
import { Link } from "@/shared/router";

import type { ClassSubject, Member, WorkspaceClass } from "./api";

import { ClassTerm } from "./ClassTerm";
import { memberLabel } from "./membersModel";
import { RenameClass } from "./RenameClass";
import { useWorkspaceTeaching } from "./useWorkspaces";
import {
  BlockLabel,
  BoxedList,
  ClassCardBody,
  ItemDetail,
  MutedNote,
  ReadOnlySubjectRow,
  Stack,
  SubjectName,
  SubjectRow,
  TeacherChoice,
  TeacherChoices,
} from "./WorkspaceParts";

const SETUP_PATH = "/app/setup";

type Assign = ReturnType<typeof useWorkspaceTeaching>["assign"];
type Rename = ReturnType<typeof useWorkspaceTeaching>["rename"];

type ClassStaff = {
  assign: Assign;
  canChange: boolean;
  members: Member[];
  rename: Rename;
};

function SubjectTeachers({
  classroom,
  subject,
  members,
  assign,
}: {
  assign: Assign;
  classroom: WorkspaceClass;
  members: Member[];
  subject: ClassSubject;
}) {
  const teaching = new Set(subject.teachers.map((teacher) => teacher.user_id));
  return (
    <SubjectRow>
      <SubjectName>{subject.subject}</SubjectName>
      <TeacherChoices>
        {members.map((member) => {
          const id = `${classroom.class_id}-${subject.course_id}-${member.user_id}`;
          return (
            <TeacherChoice key={member.user_id}>
              <Checkbox
                checked={teaching.has(member.user_id)}
                disabled={assign.isPending}
                id={id}
                onCheckedChange={(teaches) =>
                  assign.mutate({
                    classId: classroom.class_id,
                    courseId: subject.course_id,
                    userId: member.user_id,
                    teaches,
                  })
                }
              />
              <Label className="font-normal text-muted-foreground" htmlFor={id}>
                {memberLabel(member)}
              </Label>
            </TeacherChoice>
          );
        })}
      </TeacherChoices>
    </SubjectRow>
  );
}

function ReadOnlyTeachers({ subject }: { subject: ClassSubject }) {
  const names = subject.teachers.map((teacher) => teacher.name).join(", ");
  const detail = names || "No teacher yet";
  return (
    <ReadOnlySubjectRow>
      <SubjectName>{subject.subject}</SubjectName>
      <ItemDetail>{detail}</ItemDetail>
    </ReadOnlySubjectRow>
  );
}

/** A subject's teachers: ticked by someone who may change them, listed for everyone else. */
function SubjectEntry({
  classroom,
  subject,
  staff,
}: {
  classroom: WorkspaceClass;
  staff: ClassStaff;
  subject: ClassSubject;
}) {
  if (!staff.canChange) {
    return <ReadOnlyTeachers subject={subject} />;
  }
  return <SubjectTeachers assign={staff.assign} classroom={classroom} members={staff.members} subject={subject} />;
}

/** One class: its name and grade, the term open, and each subject with who teaches it. */
function ClassCard({ classroom, staff }: { classroom: WorkspaceClass; staff: ClassStaff }) {
  const [renaming, setRenaming] = useState(false);
  const showRename = staff.canChange && !renaming;
  return (
    <Card aria-label={classroom.name} as="section" data-testid="class-card">
      <CardHeader>
        <CardTitle>{classroom.name}</CardTitle>
        <CardDescription>Grade {classroom.grade}</CardDescription>
        {showRename && (
          <CardAction>
            <Button data-testid="class-rename" size="sm" variant="outline" onClick={() => setRenaming(true)}>
              Rename
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <ClassCardBody>
        {renaming && <RenameClass classroom={classroom} rename={staff.rename} onDone={() => setRenaming(false)} />}
        <ClassTerm classId={classroom.class_id} />
        <Stack gap={2}>
          <BlockLabel>Subjects</BlockLabel>
          <BoxedList>
            {classroom.subjects.map((subject) => (
              <SubjectEntry key={subject.course_id} classroom={classroom} staff={staff} subject={subject} />
            ))}
          </BoxedList>
        </Stack>
      </ClassCardBody>
    </Card>
  );
}

/** A workspace's classes; its owner renames them, ticks who teaches each subject, and adds classes. */
export function WorkspaceClassList({ workspaceId, members }: { members: Member[]; workspaceId: string }) {
  const { teaching, isError, assign, rename } = useWorkspaceTeaching(workspaceId);
  if (!teaching) {
    if (isError) {
      return <ErrorMessage alert>The classes did not load. Refresh to try again.</ErrorMessage>;
    }
    return null;
  }
  const noClasses = teaching.classes.length === 0;
  const staff = { members, canChange: teaching.can_change, assign, rename };
  return (
    <Stack gap={4}>
      {noClasses && <MutedNote>No class yet.</MutedNote>}
      {teaching.classes.map((classroom) => (
        <ClassCard key={classroom.class_id} classroom={classroom} staff={staff} />
      ))}
      {assign.isError && (
        <ErrorMessage alert>{errorDetail(assign.error, "The teacher could not be changed.")}</ErrorMessage>
      )}
      {teaching.can_change && (
        <Card size="sm">
          <CardHeader>
            <CardTitle>Teach another class</CardTitle>
            <CardDescription>
              Another arm, such as JSS1 Blue, or another subject. Each class has its own learners.
            </CardDescription>
            <CardAction>
              <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={SETUP_PATH}>
                Add a class
              </Link>
            </CardAction>
          </CardHeader>
        </Card>
      )}
    </Stack>
  );
}
