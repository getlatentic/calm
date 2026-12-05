import { useMemo, useState, type ReactElement } from "react";
import { Link } from "@/shared/router";
import { assertNever } from "@/shared/lib/assertNever";

import { buttonVariants } from "@/shared/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect, type Option } from "@/shared/components/ui/option-select";

import {
  useCreateResearchLearner,
  useResearchLearners,
  useSchoolClasses,
} from "../hooks/useSchoolSetup";
import { resolveCurrentLearners, type CurrentLearnersView } from "../lib/currentLearnersView";
import { classOptions, learnerLine, selectedClassIdOf } from "../lib/setupViews";
import type { CreateResearchLearnerRequest } from "../types";
import { SchoolLearnerForm } from "./SchoolLearnerForm";
import { ClassPicker, Muted, RecordCard, SetupList, SetupPanel } from "./SetupParts";

type SchoolLearnersTabProps = {
  schoolId: string;
};

function CurrentLearners({ view }: { view: CurrentLearnersView }): ReactElement {
  switch (view.kind) {
    case "noClassPicked":
      return <Muted>Select a class to view learners.</Muted>;
    case "empty":
      return <Muted>No learners in this class yet.</Muted>;
    case "learners":
      return (
        <>
          {view.learners.map((learner) => (
            <RecordCard
              key={learner.student_id}
              title={learner.full_name}
              lines={[learnerLine(learner)]}
            />
          ))}
        </>
      );
    default:
      return assertNever(view);
  }
}

const CLASS_SELECT = { className: "w-auto min-w-56", id: "learners-class", placeholder: "Select class" } as const;

function NoClasses({ schoolId }: { schoolId: string }) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyTitle>No classes yet</EmptyTitle>
        <EmptyDescription>Add a class first, then enrol its learners here.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href={`/admin/schools/${schoolId}/classes`} className={buttonVariants({ variant: "outline" })}>
          Go to Classes
        </Link>
      </EmptyContent>
    </Empty>
  );
}

function LearnerClassPicker({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value: string | null;
  onChange: (classId: string) => void;
}) {
  return (
    <ClassPicker>
      <Label className="font-semibold text-foreground" htmlFor="learners-class">
        Class
      </Label>
      <OptionSelect {...CLASS_SELECT} onValueChange={onChange} options={options} value={value} />
    </ClassPicker>
  );
}

/** Renders the learner assignment tab for a selected school. */
export function SchoolLearnersTab({ schoolId }: SchoolLearnersTabProps) {
  const [pickedClassId, setPickedClassId] = useState("");
  const classesQuery = useSchoolClasses(schoolId);
  const createLearner = useCreateResearchLearner();
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const selectedClassId = selectedClassIdOf(pickedClassId, classes);
  const learnersQuery = useResearchLearners(selectedClassId || undefined);
  const selectedClass = classes.find((item) => item.id === selectedClassId);
  const noClasses = !classesQuery.isLoading && classes.length === 0;
  const hasClasses = !noClasses;
  const selectedGrade = selectedClass?.grade ?? "";
  const options = classOptions(classes);
  const selectedValue = selectedClassId || null;
  const currentLearners = resolveCurrentLearners({ classId: selectedClassId, learners: learnersQuery.data?.items });
  const createFor = (values: CreateResearchLearnerRequest) => createLearner.mutateAsync(values).then(() => undefined);

  return (
    <SetupPanel eyebrow="Learners" title="Assign and review learners by class" spacing={5}>
      {noClasses && <NoClasses schoolId={schoolId} />}
      {hasClasses && (
        <>
          <LearnerClassPicker options={options} value={selectedValue} onChange={setPickedClassId} />

          {selectedClass && (
            <SchoolLearnerForm
              classId={selectedClass.id}
              grade={selectedGrade}
              isLoading={createLearner.isPending}
              onSubmit={createFor}
            />
          )}

          <SetupList title="Current learners">
            <CurrentLearners view={currentLearners} />
          </SetupList>
        </>
      )}
    </SetupPanel>
  );
}
