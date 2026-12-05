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
import { assertNever } from "@/shared/lib/assertNever";

import { NowLesson } from "../components/NowLesson";
import { ErrorAlert, MutedText } from "../components/PageParts";
import { HomeMain, NotesSection, ToDoStack } from "../components/WorkspaceParts";
import { learnerToday, type LearnerToday } from "../lib/studentLessons";
import { resolveToDoView, type ToDoView } from "../lib/toDoView";
import { toDoCount, toDoTabLabel, workspaceHeading } from "../lib/workspaceCopy";

/** The heading: a welcome until the learner has taken a test, then their lessons. */
function Heading({
  firstVisit,
  name,
  className,
}: {
  className: null | string;
  firstVisit: boolean;
  name: null | string;
}) {
  const { title, lede } = workspaceHeading(firstVisit, name, className);
  return <PageHeader lede={lede} title={title} />;
}

function NothingToDo({ onSeeAll }: { onSeeAll: () => void }) {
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

function NowToDo({ view }: { view: Extract<ToDoView, { kind: "now" }> }) {
  return (
    <ToDoStack>
      <NowLesson lesson={view.now} />
      {view.showNotes && (
        <NotesSection>
          <LessonSyllabusList lessons={view.notes} />
        </NotesSection>
      )}
      {view.showEarlier && (
        <Collapsible className="flex flex-col gap-2" data-testid="earlier-tests">
          <CollapsibleTrigger className={buttonVariants({ variant: "ghost", className: "self-start" })}>
            Earlier tests ({view.earlierCount})
            <ChevronDownIcon aria-hidden="true" />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-2">
            <MutedText>From before this week. Your teacher may ask you to catch up on some.</MutedText>
            <LessonSyllabusList lessons={view.earlier} />
          </CollapsibleContent>
        </Collapsible>
      )}
    </ToDoStack>
  );
}

/** Now: one lesson to act on, the notes to read, and older open tests folded away. */
function ToDo({ today, onSeeAll }: { onSeeAll: () => void; today: LearnerToday }) {
  const view = resolveToDoView(today);
  switch (view.kind) {
    case "nothing":
      return <NothingToDo onSeeAll={onSeeAll} />;
    case "now":
      return <NowToDo view={view} />;
    default:
      return assertNever(view);
  }
}

function ToDoTab({ loading, today, onSeeAll }: { loading: boolean; onSeeAll: () => void; today: LearnerToday }) {
  if (loading) {
    return <ContentSkeleton label="Loading your lessons" />;
  }
  return <ToDo today={today} onSeeAll={onSeeAll} />;
}

const SUBJECT_TOGGLE = {
  "aria-label": "Subject",
  variant: "outline",
  size: "sm",
  spacing: 1,
  className: "flex-wrap",
} as const;

function AllLessons({
  subjects,
  loading,
}: {
  loading: boolean;
  subjects: ReturnType<typeof useStudentSyllabus>["subjects"];
}) {
  const [chosen, setChosen] = useState<null | string>(null);
  const subject = chosen ?? subjects.at(0)?.subject ?? null;
  const lessons = subjects.find((each) => each.subject === subject)?.lessons ?? [];
  const showSubjectPicker = subjects.length > 1;
  const selected = subject ? [subject] : [];
  const choose = (next: string[]) => {
    if (next[0]) {
      setChosen(next[0]);
    }
  };
  return (
    <>
      {showSubjectPicker && (
        <ToggleGroup {...SUBJECT_TOGGLE} value={selected} onValueChange={choose}>
          {subjects.map((each) => (
            <ToggleGroupItem key={each.subject} value={each.subject}>
              {each.subject} ({each.lessons.length})
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <LessonSyllabusList lessons={lessons} loading={loading} />
    </>
  );
}

/** ``/learn``: a learner's lessons, what to do now on one tab and every lesson by subject on the other. */
export default function StudentWorkspacePage() {
  const { studentId, student } = useStudentAuth();
  const { packs } = useStudentWorkspace(studentId);
  const { subjects, lessonsQuery } = useStudentSyllabus(studentId, packs);
  const today = learnerToday(subjects);
  const hasNow = Boolean(today.now);
  const toDoLabel = toDoTabLabel(toDoCount(hasNow, today.notes.length));
  const [tab, setTab] = useState<null | string>(null);
  const openTab = tab ?? (hasNow ? "to-do" : "all");
  const firstName = student?.full_name.trim().split(/\s+/)[0] ?? null;
  const className = student?.class_name ?? null;
  const showLoadError = lessonsQuery.isError;
  const { isLoading } = lessonsQuery;
  const showAll = () => setTab("all");

  return (
    <HomeMain>
      <Heading className={className} firstVisit={today.firstVisit} name={firstName} />
      {showLoadError && <ErrorAlert>Your lessons did not load. Refresh in a moment.</ErrorAlert>}
      <Tabs value={openTab} onValueChange={(next) => setTab(String(next))}>
        <TabsList>
          <TabsTrigger value="to-do">{toDoLabel}</TabsTrigger>
          <TabsTrigger value="all">All lessons</TabsTrigger>
        </TabsList>
        <TabsContent className="pt-4" value="to-do">
          <ToDoTab loading={isLoading} today={today} onSeeAll={showAll} />
        </TabsContent>
        <TabsContent className="flex flex-col gap-4 pt-4" value="all">
          <AllLessons loading={isLoading} subjects={subjects} />
        </TabsContent>
      </Tabs>
    </HomeMain>
  );
}
