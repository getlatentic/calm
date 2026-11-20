import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import LessonSyllabusList from "@/features/student/components/LessonSyllabusList";
import { useStudentAuth } from "@/features/student/context/StudentContext";
import { useStudentSyllabus } from "@/features/student/hooks/useStudentSyllabus";
import { useStudentWorkspace } from "@/features/student/hooks/useStudentWorkspace";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { NowLesson } from "../components/NowLesson";
import { learnerToday, type LearnerToday } from "../lib/studentLessons";

/** The heading: a welcome until the learner has taken a test, then their lessons. */
function Heading({ firstVisit, name, className }: { firstVisit: boolean; name: string | null; className: string | null }) {
  if (!firstVisit) return <PageHeader title="Your lessons" lede="Take each lesson's test, then read the revision note made for you." />;
  return (
    <PageHeader
      title={name ? `Welcome, ${name}` : "Welcome"}
      lede={`${className ? `You're in ${className}. ` : ""}After each lesson you take a short test, then get a revision note made for you.`}
    />
  );
}

/** Now: one lesson to act on, the notes to read, and older open tests folded away. */
function ToDo({ today, onSeeAll }: { today: LearnerToday; onSeeAll: () => void }) {
  if (!today.now) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>Nothing to do now</EmptyTitle>
          <EmptyDescription>A lesson appears here when its test opens or your revision note is ready.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={onSeeAll}>
            See all lessons
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <NowLesson lesson={today.now} />
      {today.notes.length > 0 ? (
        <section aria-labelledby="notes-heading" className="flex flex-col gap-2">
          <h2 id="notes-heading" className="text-sm font-medium text-muted-foreground">
            Revision notes to read
          </h2>
          <LessonSyllabusList lessons={today.notes} />
        </section>
      ) : null}
      {today.earlier.length > 0 ? (
        <Collapsible className="flex flex-col gap-2" data-testid="earlier-tests">
          <CollapsibleTrigger className={buttonVariants({ variant: "ghost", className: "self-start" })}>
            Earlier tests ({today.earlier.length})
            <ChevronDownIcon aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">From before this week. Your teacher may ask you to catch up on some.</p>
            <LessonSyllabusList lessons={today.earlier} />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
}

/** ``/learn``: a learner's lessons, what to do now on one tab and every lesson by subject on the other. */
export default function StudentWorkspacePage() {
  const { studentId, student } = useStudentAuth();
  const { packs } = useStudentWorkspace(studentId);
  const { subjects, lessonsQuery } = useStudentSyllabus(studentId, packs);
  const today = learnerToday(subjects);
  // Earlier tests are catching up, not what to do now, so they are not counted.
  const toDoCount = (today.now ? 1 : 0) + today.notes.length;
  const [tab, setTab] = useState<string | null>(null);
  const openTab = tab ?? (today.now ? "to-do" : "all");
  const firstName = student?.full_name.trim().split(/\s+/)[0] ?? null;

  return (
    <main data-testid="student-home" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-6 pb-12 sm:px-6 sm:pt-10">
      <Heading firstVisit={today.firstVisit} name={firstName} className={student?.class_name ?? null} />
      {lessonsQuery.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Your lessons did not load. Refresh in a moment.
        </p>
      ) : null}
      <Tabs value={openTab} onValueChange={(next) => setTab(String(next))}>
        <TabsList>
          <TabsTrigger value="to-do">To do{toDoCount > 0 ? ` (${toDoCount})` : ""}</TabsTrigger>
          <TabsTrigger value="all">All lessons</TabsTrigger>
        </TabsList>
        <TabsContent value="to-do" className="pt-4">
          {lessonsQuery.isLoading ? <ContentSkeleton label="Loading your lessons" /> : <ToDo today={today} onSeeAll={() => setTab("all")} />}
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
