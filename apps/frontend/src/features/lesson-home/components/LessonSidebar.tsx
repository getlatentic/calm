import { BackLink } from "@/shared/components/ui/NarrowPage";
import { SidebarNav } from "@/shared/components/workspace/SidebarNav";

import { useLessonSidebar } from "../hooks/useLessonSidebar";
import { LessonTitleLink, SidebarColumn, SidebarHeading } from "./SidebarParts";

/** Inside a lesson: the way back to the class, the lesson's name, and its plan and materials. */
export function LessonSidebar({ lessonPeriodId }: { lessonPeriodId: string }) {
  const sidebar = useLessonSidebar(lessonPeriodId);
  return (
    <SidebarColumn>
      <SidebarHeading>
        <BackLink href="/app/lessons" size="xs">
          ‹ {sidebar.classLabel}
        </BackLink>
        <LessonTitleLink current={sidebar.isOnHome} href={sidebar.lessonHome} title={sidebar.title} />
      </SidebarHeading>
      {sidebar.groups && <SidebarNav groups={sidebar.groups} label="Lesson" />}
    </SidebarColumn>
  );
}
