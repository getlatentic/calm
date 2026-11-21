import { ArrowLeftIcon } from "lucide-react";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { lessonOf } from "@/features/lesson-home/lib/lessonHome";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/shared/components/ui/breadcrumb";
import { Link } from "@/shared/router";

import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { useLessonScope } from "../hooks/useLessonScope";

/** Where the teacher is: the class and term, and inside a lesson the class, then the lesson. */
export function TeacherCrumbs() {
  const { currentWorkspace } = useTeachingWorkspace();
  const { lessonPeriodId } = useLessonScope();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  if (!currentWorkspace) return null;

  const classAndSubject = [
    currentWorkspace.class_name,
    currentWorkspace.subject_name,
  ]
    .filter(Boolean)
    .join(" · ");
  const lesson = lessonPeriodId ? lessonOf(scheme.data, lessonPeriodId) : null;
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {lesson ? (
          <>
            {/* On a phone the class crumb is hidden, so a back arrow returns to the lessons. */}
            <BreadcrumbItem className="shrink-0 sm:hidden">
              <BreadcrumbLink
                render={
                  <Link href="/app/lessons" aria-label="Back to lessons" />
                }
              >
                <ArrowLeftIcon aria-hidden="true" className="size-4" />
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbItem className="hidden shrink-0 sm:inline-flex">
              <BreadcrumbLink render={<Link href="/app/lessons" />}>
                {classAndSubject}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden sm:block" />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">
                {lesson.title}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </>
        ) : (
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate">
              {[classAndSubject, currentWorkspace.term]
                .filter(Boolean)
                .join(" · ")}
            </BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
