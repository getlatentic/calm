"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { usePlanGenerator } from "../hooks/usePlanGenerator";
import { useSessionPlans } from "../hooks/useSessionPlans";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { GeneratorForm } from "../components/GeneratorForm";
import { GeneratorOutput } from "../components/GeneratorOutput";
import { GeneratorStatus, parseGenerateError } from "../components/GeneratorStatus";
import { SessionHistoryCard } from "../components/SessionHistoryCard";

import { SyllabusBrowser } from "@/features/curriculum/components/SyllabusBrowser";

interface LessonPlanGeneratorPageProps {
  initialPlanId?: string;
}

/**
 * Hosts the lesson-plan generator workspace alongside the syllabus browser.
 */
export default function LessonPlanGeneratorPage({
  initialPlanId,
}: LessonPlanGeneratorPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSessionId = searchParams.get("session_id");

  const { planData, generate, approve, isGenerating, isApproving, generateError } =
    usePlanGenerator(initialPlanId);

  /* State for the selected session from Syllabus Browser */
  const [selectedSession, setSelectedSession] = useState<{
    term: string;
    week: number;
    session_id: string;
    topic: string;
    subtopic_title: string;
  } | null>(null);

  // Helper to resolve session details from scheme if we only have ID
  // (e.g. from URL params when starting fresh)
  const { currentWorkspace } = useTeachingWorkspace();
  const tcsId = currentWorkspace?.term_class_subject_id;
  const previousWorkspaceId = useRef<string | null>(currentWorkspace?.id || null);
  const [forceNew, setForceNew] = useState(false);

  const { data: scheme } = useSchemeOfWork(tcsId);

  // effect: Restore session context from PlanData (priority) OR URL Params
  useEffect(() => {
    // 1. If we have a full Plan Data, rely on it (it's the source of truth for THIS plan)
    if (planData?.session_id) {
      if (selectedSession?.session_id !== planData.session_id) {
        setSelectedSession({
          session_id: planData.session_id,
          topic: planData.session_plan.topic || "Unknown Topic",
          subtopic_title:
            planData.session_plan.subtopic || "Unknown Subtopic",
          term: planData.session_plan.term || "First Term",
          week: planData.session_plan.week || 1,
        });
      }
      return;
    }

    // 2. If no planData but we have a URL session_id param, look it up in the scheme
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
  }, [planData, urlSessionId, scheme, selectedSession?.session_id]);

  useEffect(() => {
    const nextWorkspaceId = currentWorkspace?.id || null;
    const didWorkspaceChange =
      previousWorkspaceId.current !== null &&
      previousWorkspaceId.current !== nextWorkspaceId;

    if (didWorkspaceChange) {
      setSelectedSession(null);
      setForceNew(false);

      if (initialPlanId || urlSessionId) {
        router.replace("/teacher/lesson-plan");
      }
    }

    previousWorkspaceId.current = nextWorkspaceId;
  }, [
    currentWorkspace?.id,
    initialPlanId,
    router,
    urlSessionId,
  ]);

  const { data: sessionPlans } = useSessionPlans(selectedSession?.session_id);
  const latestPlan = sessionPlans?.[0];
  const showSessionHistory = Boolean(latestPlan && !forceNew && !planData);

  // Reset forceNew when session changes
  useEffect(() => {
    setForceNew(false);
  }, [selectedSession?.session_id]);

  const handleRegenerate = () => {
    const sid = selectedSession?.session_id || planData?.session_id;
    if (sid) {
      setForceNew(true);
      router.push(`/teacher/lesson-plan/new?session_id=${sid}`);
    }
  };

  const handleSessionSelect = (session: {
    session_id: string;
    existingPlanId?: string;
  }) => {
    // If the selected session has an existing plan, navigate to that plan
    if (session.existingPlanId) {
      router.push(
        `/teacher/lesson-plan/${session.existingPlanId}?session_id=${session.session_id}`
      );
    } else {
      // No plan exists for this session, navigate to /new to create one
      router.push(`/teacher/lesson-plan/new?session_id=${session.session_id}`);
    }
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] overflow-hidden bg-(--sunken)/50">
      {/* Sidebar: Syllabus Map (Fixed Left) */}
      <aside className="w-[300px] shrink-0 border-r border-border bg-(--surface) backdrop-blur-sm flex flex-col h-full">
        <div className="p-4 border-b border-border/50 bg-(--surface) backdrop-blur sticky top-0 z-10 flex items-center justify-between">
          <div>
            <h2 className="font-display font-medium text-lg text-(--ink)">
              Syllabus Map
            </h2>
            {scheme?.term && (
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {scheme.term}
              </span>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
          <SyllabusBrowser
            tcsId={tcsId}
            selectedSessionId={selectedSession?.session_id}
            isEditable={false}
            onSessionSelect={handleSessionSelect}
          />
        </div>
      </aside>

      {/* Main Content Area (Scrollable Right) */}
      <main className="flex-1 overflow-y-auto min-w-0">
        <div className="max-w-[1600px] mx-auto p-6 lg:p-8 space-y-6 lg:space-y-8">
          {/* Header Section */}
          <header className="flex flex-col gap-1">
            <div className="flex items-center gap-3 mb-2">
              <span className="px-2 py-0.5 rounded-none bg-(--accent-soft) text-(--accent-deep) text-[10px] font-bold uppercase tracking-wider">
                Phase 1
              </span>
            </div>
            <h1 className="text-3xl font-display font-semibold text-(--ink) tracking-tight">
              Lesson Plan Generator
            </h1>
            <p className="text-(--ink-2)">
              Select a unit from the sidebar to configure and generate your
              lesson plan.
            </p>
          </header>

          <div className="space-y-6">
            {showSessionHistory ? (
              <SessionHistoryCard
                versions={sessionPlans || []}
                onResume={(versionId) =>
                  router.push(`/teacher/lesson-plan/${versionId}`)
                }
                onPreview={(packId) =>
                  router.push(`/teacher/lesson-preview/${packId}`)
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
                        router.replace(`/teacher/lesson-plan/${data.plan_id}`);
                      },
                    }
                  );
                }}
                isGenerating={isGenerating}
                selectedSession={selectedSession}
                hasPlan={Boolean(planData)}
              />
            )}

            {!planData ? (
              <GeneratorStatus
                state={isGenerating ? "loading" : generateError ? "error" : "idle"}
                errorMessage={generateError ? parseGenerateError(generateError) : undefined}
                onRetry={generateError ? handleRegenerate : undefined}
              />
            ) : (
              <GeneratorOutput
                planData={planData}
                isApproving={isApproving}
                onApprove={(id) => approve(id)}
                onRegenerate={handleRegenerate}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
