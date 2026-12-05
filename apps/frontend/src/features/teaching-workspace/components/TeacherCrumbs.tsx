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
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { useLessonScope } from "../hooks/useLessonScope";
import { type CrumbsView, resolveCrumbs } from "../lib/crumbsView";

function CrumbsBody({ crumbs }: { crumbs: CrumbsView }) {
  switch (crumbs.kind) {
    case "lesson":
      return (
        <>
          {/* On a phone the class crumb is hidden, so a back arrow returns to the lessons. */}
          <BreadcrumbItem className="shrink-0 sm:hidden">
            <BreadcrumbLink render={<Link aria-label="Back to lessons" href="/app/lessons" />}>
              <ArrowLeftIcon aria-hidden="true" className="size-4" />
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem className="hidden shrink-0 sm:inline-flex">
            <BreadcrumbLink render={<Link href="/app/lessons" />}>{crumbs.classAndSubject}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden sm:block" />
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate">{crumbs.lessonTitle}</BreadcrumbPage>
          </BreadcrumbItem>
        </>
      );
    case "term":
      return (
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">{crumbs.label}</BreadcrumbPage>
        </BreadcrumbItem>
      );
    default:
      return assertNever(crumbs);
  }
}

/** Where the teacher is: the class and term, and inside a lesson the class, then the lesson. */
export function TeacherCrumbs() {
  const { currentWorkspace } = useTeachingWorkspace();
  const { lessonPeriodId } = useLessonScope();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  if (!currentWorkspace) {
    return null;
  }

  const lesson = lessonPeriodId ? lessonOf(scheme.data, lessonPeriodId) : null;
  const crumbs = resolveCrumbs(currentWorkspace, lesson);
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        <CrumbsBody crumbs={crumbs} />
      </BreadcrumbList>
    </Breadcrumb>
  );
}
