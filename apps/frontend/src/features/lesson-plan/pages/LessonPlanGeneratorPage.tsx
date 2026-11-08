import { useRouter, useSearchParams } from "@/shared/router";
import { useEffect, useRef, useState } from "react";

import { usePlanGenerator } from "../hooks/usePlanGenerator";
import { useSessionPlans } from "../hooks/useSessionPlans";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { GeneratorForm } from "../components/GeneratorForm";
import {
  GeneratorStatus,
  parseGenerateError,
} from "../components/GeneratorStatus";
import { useDraftingProgress } from "../hooks/useDraftingProgress";
import { SessionHistoryCard } from "../components/SessionHistoryCard";
import { SelectedLessonBar } from "../components/SelectedLessonBar";

import { SyllabusBrowser } from "@/features/curriculum/components/SyllabusBrowser";
import { Drawer } from "@/shared/components/ui/Drawer";

/**
 * Hosts the lesson-plan generator workspace alongside the syllabus browser. A plan it makes
 * opens on its own page.
 */
export default function LessonPlanGeneratorPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSessionId = searchParams.get("session_id");

  const { generate, isGenerating, generateError } = usePlanGenerator();

  /* State for the selected session from Syllabus Browser */
  const [selectedSession, setSelectedSession] = useState<{
    term: string;
    week: number;
    session_id: string;
    topic: string;
    subtopic_title: string;
  } | null>(null);
  const progress = useDraftingProgress(
    selectedSession?.session_id,
    isGenerating,
  );

  // Helper to resolve session details from scheme if we only have ID
  // (e.g. from URL params when starting fresh)
  const { currentWorkspace } = useTeachingWorkspace();
  const tcsId = currentWorkspace?.term_class_subject_id;
  const previousWorkspaceId = useRef<string | null>(
    currentWorkspace?.id || null,
  );
  const [forceNew, setForceNew] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: scheme } = useSchemeOfWork(tcsId);

  // effect: Restore the session context from the URL's session id
  useEffect(() => {
    // Look the URL's session up in the scheme
    if (urlSessionId && scheme) {
      // Find the session in the scheme data
      for (const week of scheme.weeks || []) {
        const day = week.lesson_periods?.find((d) => d.id === urlSessionId);
        if (day) {
          // Only update if it's a different session
          if (selectedSession?.session_id !== day.id) {
            setSelectedSession({
              session_id: day.id,
              topic: week.title || "Unknown Topic",
              subtopic_title: day.subtopic_title || "Unknown Subtopic",
              term: scheme.term || "First Term",
              week: week.week_number || 1,
            });
          }
          return;
        }
      }

      setSelectedSession(null);
    }
  }, [urlSessionId, scheme, selectedSession?.session_id]);

  useEffect(() => {
    const nextWorkspaceId = currentWorkspace?.id || null;
    const didWorkspaceChange =
      previousWorkspaceId.current !== null &&
      previousWorkspaceId.current !== nextWorkspaceId;

    if (didWorkspaceChange) {
      setSelectedSession(null);
      setForceNew(false);

      if (urlSessionId) {
        router.replace("/research/teacher/lesson-plan");
      }
    }

    previousWorkspaceId.current = nextWorkspaceId;
  }, [currentWorkspace?.id, router, urlSessionId]);

  const { data: sessionPlans } = useSessionPlans(selectedSession?.session_id);
  const latestPlan = sessionPlans?.[0];
  // Asking for a new plan (`regenerate`) goes straight to the form, past the lesson's plans.
  const wantsNewPlan = forceNew || searchParams.get("regenerate") === "1";
  const showSessionHistory = Boolean(latestPlan && !wantsNewPlan);

  // Reset forceNew when session changes
  useEffect(() => {
    setForceNew(false);
  }, [selectedSession?.session_id]);

  const handleRegenerate = () => {
    const sid = selectedSession?.session_id;
    if (sid) {
      setForceNew(true);
      router.push(
        `/research/teacher/lesson-plan/new?session_id=${sid}&regenerate=1`,
      );
    }
  };

  const handleSessionSelect = (session: {
    session_id: string;
    existingPlanId?: string;
  }) => {
    // If the selected session has an existing plan, navigate to that plan
    if (session.existingPlanId) {
      router.push(
        `/research/teacher/lesson-plan/${session.existingPlanId}?session_id=${session.session_id}`,
      );
    } else {
      // No plan exists for this session, navigate to /new to create one
      router.push(
        `/research/teacher/lesson-plan/new?session_id=${session.session_id}`,
      );
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-(--accent)">
          Phase 1 · Teacher
        </p>
        <h1 className="text-3xl font-display font-semibold tracking-tight text-(--ink)">
          Lesson Plan Generator
        </h1>
        <p className="text-(--ink-2)">
          Pick a lesson, configure its inputs, then generate, revise and approve
          the plan.
        </p>
      </header>

      <SelectedLessonBar
        session={selectedSession}
        homeHref={
          selectedSession
            ? `/research/teacher/lessons/${selectedSession.session_id}`
            : undefined
        }
        onChange={() => setDrawerOpen(true)}
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={scheme?.term ? `Syllabus map · ${scheme.term}` : "Syllabus map"}
      >
        <SyllabusBrowser
          tcsId={tcsId}
          selectedSessionId={selectedSession?.session_id}
          isEditable={false}
          onSessionSelect={(session) => {
            handleSessionSelect(session);
            setDrawerOpen(false);
          }}
        />
      </Drawer>

      <div className="space-y-6">
        {showSessionHistory ? (
          <SessionHistoryCard
            versions={sessionPlans || []}
            onResume={(versionId) =>
              router.push(`/research/teacher/lesson-plan/${versionId}`)
            }
            onPreview={(packId) =>
              router.push(`/research/teacher/lesson-preview/${packId}`)
            }
            onNewVersion={() => setForceNew(true)}
          />
        ) : (
          <GeneratorForm
            onGenerate={(values) => {
              if (!currentWorkspace?.teacher_id) {
                console.error("No teacher ID found");
                return;
              }
              generate(
                {
                  ...values,
                  teacher_id: currentWorkspace.teacher_id,
                },
                {
                  onSuccess: (data) => {
                    router.replace(
                      `/research/teacher/lesson-plan/${data.plan_id}`,
                    );
                  },
                },
              );
            }}
            isGenerating={isGenerating}
            selectedSession={selectedSession}
          />
        )}

        <GeneratorStatus
          state={isGenerating ? "loading" : generateError ? "error" : "idle"}
          errorMessage={
            generateError ? parseGenerateError(generateError) : undefined
          }
          onRetry={generateError ? handleRegenerate : undefined}
          progress={progress}
        />
      </div>
    </div>
  );
}
