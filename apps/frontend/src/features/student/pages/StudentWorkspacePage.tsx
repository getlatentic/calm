import { useState } from "react";

import LessonSyllabusList from "@/features/student/components/LessonSyllabusList";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useStudentSyllabus } from "@/features/student/hooks/useStudentSyllabus";
import { useStudentWorkspace } from "@/features/student/hooks/useStudentWorkspace";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { lessonsToDo } from "../lib/studentLessons";

/** ``/learn``: a learner's lessons, what to do now on one tab and every lesson by subject on the other. */
export default function StudentWorkspacePage() {
  const { studentId } = useStudentAuth();
  const { packs } = useStudentWorkspace(studentId);
  const { subjects, lessonsQuery } = useStudentSyllabus(studentId, packs);
  const toDo = lessonsToDo(subjects);
  const [tab, setTab] = useState<string | null>(null);
  const openTab = tab ?? (toDo.length > 0 ? "to-do" : "all");

  return (
    <main data-testid="student-home" className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pt-6 pb-12 sm:px-6 sm:pt-10">
      <PageHeader
        title="Your lessons"
        lede="Open a lesson to take its assessment and read your revision note."
      />
      {lessonsQuery.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Your lessons did not load. Refresh in a moment.
        </p>
      ) : null}
      <Tabs value={openTab} onValueChange={(next) => setTab(String(next))}>
        <TabsList>
          <TabsTrigger value="to-do">To do{toDo.length > 0 ? ` (${toDo.length})` : ""}</TabsTrigger>
          <TabsTrigger value="all">All lessons</TabsTrigger>
        </TabsList>
        <TabsContent value="to-do" className="pt-4">
          {toDo.length > 0 ? (
            <LessonSyllabusList lessons={toDo} />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing to do now. A lesson appears here when its assessment opens or its revision note is ready.</p>
          )}
        </TabsContent>
        <TabsContent value="all" className="flex flex-col gap-4 pt-4">
          <AllLessons subjects={subjects} loading={lessonsQuery.isLoading} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

function AllLessons({ subjects, loading }: { subjects: ReturnType<typeof useStudentSyllabus>["subjects"]; loading: boolean }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const subject = chosen ?? subjects[0]?.subject ?? null;
  const lessons = subjects.find((each) => each.subject === subject)?.lessons ?? [];
  return (
    <>
      {subjects.length > 1 ? (
        <ToggleGroup
          aria-label="Subject"
          variant="outline"
          size="sm"
          spacing={1}
          value={subject ? [subject] : []}
          onValueChange={(next) => next[0] && setChosen(next[0])}
          className="flex-wrap"
        >
          {subjects.map((each) => (
            <ToggleGroupItem key={each.subject} value={each.subject}>
              {each.subject} ({each.lessons.length})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
      <LessonSyllabusList lessons={lessons} loading={loading} />
    </>
  );
}
