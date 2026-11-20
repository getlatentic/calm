import { ChevronRightIcon } from "lucide-react";

import { LessonStatus, SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Badge } from "@/shared/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

type LessonSyllabusListProps = {
  lessons: SyllabusLesson[];
  loading?: boolean;
};

export const LESSON_STATUS: Record<
  LessonStatus,
  { label: string; variant: "secondary" | "outline" | "success"; hint: string }
> = {
  not_released: { label: "Not open yet", variant: "outline", hint: "Your teacher opens its test after the lesson." },
  open: { label: "Test open", variant: "secondary", hint: "Take the test to get your revision note." },
  generating: { label: "Making your note", variant: "outline", hint: "Your revision note is being made." },
  awaiting_review: { label: "With your teacher", variant: "outline", hint: "Your teacher is checking your note." },
  ready: { label: "Note ready", variant: "success", hint: "Your revision note is ready to read." },
};

export const lessonHref = (lesson: SyllabusLesson) => `/learn/lesson/${lesson.versionId}`;

/** Lessons as rows, each opening its own page (test, then revision note), with where it stands. */
export default function LessonSyllabusList({ lessons, loading = false }: LessonSyllabusListProps) {
  if (loading) return <ContentSkeleton label="Loading lessons" />;
  if (lessons.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>No lessons yet</EmptyTitle>
          <EmptyDescription>A lesson appears here once your teacher opens its test.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <ItemGroup className="gap-2">
      {lessons.map((lesson) => {
        const status = LESSON_STATUS[lesson.status];
        return (
          <Item key={lesson.versionId} variant="outline" render={<Link href={lessonHref(lesson)} />}>
            <ItemContent>
              <ItemDescription>Week {lesson.week ?? "—"}</ItemDescription>
              <ItemTitle>{lesson.title}</ItemTitle>
              <ItemDescription>{status.hint}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge variant={status.variant}>{status.label}</Badge>
              <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            </ItemActions>
          </Item>
        );
      })}
    </ItemGroup>
  );
}
