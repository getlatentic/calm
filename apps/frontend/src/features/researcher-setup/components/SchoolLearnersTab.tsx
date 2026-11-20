import { Link } from "@/shared/router";
import { useEffect, useMemo, useState } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";

import {
  useCreateResearchLearner,
  useResearchLearners,
  useSchoolClasses,
} from "../hooks/useSchoolSetup";
import { SchoolLearnerForm } from "./SchoolLearnerForm";

type SchoolLearnersTabProps = {
  schoolId: string;
};

/** Renders the learner assignment tab for a selected school. */
export function SchoolLearnersTab({ schoolId }: SchoolLearnersTabProps) {
  const [selectedClassId, setSelectedClassId] = useState("");
  const classesQuery = useSchoolClasses(schoolId);
  const createLearner = useCreateResearchLearner();
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const learnersQuery = useResearchLearners(selectedClassId || undefined);
  const selectedClass = classes.find((item) => item.id === selectedClassId);
  const noClasses = !classesQuery.isLoading && classes.length === 0;

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  return (
    <Card><CardContent className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Learners
        </p>
        <h2 className="mt-1 text-lg font-semibold text-foreground">
          Assign and review learners by class
        </h2>
      </div>

      {noClasses ? (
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
      ) : (
        <>
          <div className="space-y-2">
            <Label className="font-semibold text-foreground" htmlFor="learners-class">
              Class
            </Label>
            <OptionSelect
              className="w-auto min-w-56"
              id="learners-class"
              onValueChange={setSelectedClassId}
              options={classes.map((item) => ({
                value: item.id,
                label: `${item.name} ${item.grade ? `· ${item.grade}` : ""}`,
              }))}
              placeholder="Select class"
              value={selectedClassId || null}
            />
          </div>

          {selectedClass && (
            <SchoolLearnerForm
              classId={selectedClass.id}
              grade={selectedClass.grade ?? ""}
              isLoading={createLearner.isPending}
              onSubmit={(values) => createLearner.mutateAsync(values).then(() => undefined)}
            />
          )}

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-foreground">Current learners</h3>
            {!selectedClassId ? (
              <p className="text-sm text-muted-foreground">Select a class to view learners.</p>
            ) : learnersQuery.data?.items.length ? (
              learnersQuery.data.items.map((learner) => (
                <Card key={learner.student_id} size="sm"><CardContent className="text-muted-foreground">
                  <p className="font-semibold text-foreground">{learner.full_name}</p>
                  <p className="mt-1">
                    {learner.code ?? learner.student_id} · {learner.track}
                  </p>
                </CardContent></Card>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No learners in this class yet.</p>
            )}
          </div>
        </>
      )}
    </CardContent></Card>
  );
}
