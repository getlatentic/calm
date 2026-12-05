import { TabBar } from "@/shared/components/ui/TabBar";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { useLessonsToPrepare } from "../hooks/useLessonsToPrepare";
import { lessonsView } from "./lessonsView";
import { IntroHeader } from "./parts/IntroHeader";
import { LessonsBody } from "./parts/LessonsBody";
import { BackLink, MutedText } from "./parts/Text";
import { TeacherPage } from "./parts/TeacherPage";

const TABS = [
  { href: "/app/experiment-plans", label: "To prepare", view: "to-prepare" },
  { href: "/app/experiment-plans/all", label: "All lessons", view: "all" },
] as const;

/**
 * The teacher's lessons. **To prepare** is the queue: each lesson links to its prep hub
 * (plan → revision note → assessment → per-student notes), showing the current
 * step at a glance, and stays until every step is done. **All lessons** also lists the
 * finished ones, so a lesson can be reopened. The research conditions run in the
 * background and never surface here.
 */
export function TeacherExperimentPlansPage({ view }: { view: (typeof TABS)[number]["view"] }) {
  const me = useAuthMe();
  const teacherId = me.data?.teacher_id ?? undefined;
  const { pending, all, isLoading } = useLessonsToPrepare(teacherId);
  const showAll = view === "all";
  const title = showAll ? "All lessons" : "Lessons to prepare";
  const tabs = TABS.map((tab) => ({ ...tab, active: tab.view === view }));
  const body = lessonsView({
    signedOut: Boolean(me.data) && !teacherId,
    loading: isLoading || me.isLoading,
    lessons: showAll ? all : pending,
    all: showAll,
  });

  return (
    <TeacherPage>
      <IntroHeader eyebrow="Teacher" title={title}>
        <MutedText>
          Each lesson goes through a few steps: author and accept its plan, review and
          accept the class revision note built from it, then accept each student&apos;s
          personalised revision note once they&apos;ve taken the assessment.
        </MutedText>
        <BackLink href="/app" className="inline-block pt-1">
          ← Back to workspace
        </BackLink>
      </IntroHeader>

      <TabBar label="Lessons" tabs={tabs} />

      <LessonsBody view={body} />
    </TeacherPage>
  );
}
