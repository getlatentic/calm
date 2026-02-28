"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";

import { usePlanGenerator } from "../hooks/usePlanGenerator";
import { usePlanCompiler } from "../hooks/usePlanCompiler";
import { useSessionPlans } from "../hooks/useSessionPlans";
import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { useSyllabusMutations } from "@/features/curriculum/hooks/useSyllabusMutations";
import { useTeacher } from "@/features/personalization/context/TeacherContext";

import { GeneratorForm } from "../components/GeneratorForm";
import { GeneratorOutput } from "../components/GeneratorOutput";
import { WorkspaceBanner } from "../components/WorkspaceBanner";
import { SessionHistoryCard } from "../components/SessionHistoryCard";

import { SyllabusBrowser } from "@/features/curriculum/components/SyllabusBrowser";
import {
  EditWeekModal,
  EditDayModal,
} from "@/features/curriculum/components/SyllabusEditDialogs";

interface LessonPlanGeneratorPageProps {
  initialPlanId?: string;
}

export default function LessonPlanGeneratorPage({
  initialPlanId,
}: LessonPlanGeneratorPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSessionId = searchParams.get("session_id");

  const { planData, generate, approve, isGenerating, isApproving } =
    usePlanGenerator(initialPlanId);

  /* State for the selected session from Syllabus Browser */
  const [selectedSession, setSelectedSession] = useState<{
    term: string;
    week: number;
    session_id: string;
    topic: string;
    sub_topic: string;
  } | null>(null);

  // ... existing imports ...

  // ... inside component ...

  /* Syllabus Editing State */
  const [editState, setEditState] = useState<{
    type: "WEEK" | "ADD_DAY" | "EDIT_DAY";
    weekId?: string;
    currentTopic?: string;
    day?: {
      id: string;
      sub_topic: string;
      description?: string;
      day_number: number;
    };
  } | null>(null);

  // ... (rest of code)

  const { deleteDay } = useSyllabusMutations();

  // Helper to resolve session details from scheme if we only have ID
  // (e.g. from URL params when starting fresh)
  const { currentWorkspace } = useTeacher();
  // We try to use the plan's course OR the workspace course
  const planIr = planData?.plan_ir as
    | { course_id?: string; term?: string }
    | undefined;
  const courseIdToCheck = planIr?.course_id || currentWorkspace?.course_id;
  const termToCheck = planIr?.term || currentWorkspace?.term;

  const { data: scheme } = useSchemeOfWork(courseIdToCheck, termToCheck);

  // effect: Restore session context from PlanData (priority) OR URL Params
  useEffect(() => {
    // 1. If we have a full Plan Data, rely on it (it's the source of truth for THIS plan)
    if (planData?.session_id) {
      if (selectedSession?.session_id !== planData.session_id) {
        setSelectedSession({
          session_id: planData.session_id,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          topic: (planData.plan_ir as any).topic || "Unknown Topic",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          sub_topic: (planData.plan_ir as any).subtopic || "Unknown Subtopic",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          term: (planData.plan_ir as any).term || "First Term",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          week: (planData.plan_ir as any).week || 1,
        });
      }
      return;
    }

    // 2. If no planData but we have a URL session_id param, look it up in the scheme
    if (urlSessionId && scheme) {
      // Find the session in the scheme data
      for (const week of scheme.weeks || []) {
        const day = week.days?.find((d) => d.id === urlSessionId);
        if (day) {
          // Only update if it's a different session
          if (selectedSession?.session_id !== day.id) {
            setSelectedSession({
              session_id: day.id,
              topic: week.topic || "Unknown Topic",
              sub_topic: day.sub_topic || "Unknown Subtopic",
              term: scheme.term || "First Term",
              week: week.week_number || 1,
            });
          }
          return;
        }
      }
    }
  }, [planData, urlSessionId, scheme, selectedSession?.session_id]);

  const { data: sessionPlans } = useSessionPlans(selectedSession?.session_id);
  const latestPlan = sessionPlans?.[0];
  const [forceNew, setForceNew] = useState(false);

  // Reset forceNew when session changes
  useEffect(() => {
    setForceNew(false);
  }, [selectedSession?.session_id]);

  const {
    compile,
    isCompiling,
    compileJob,
    isStreamConnected,
    compiledPackId,
    reset: resetCompiler,
  } = usePlanCompiler(planData?.version_id, planData?.compiled_pack_id);

  const handleRegenerate = () => {
    resetCompiler();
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
    <div className="flex h-[calc(100vh-3.5rem)] overflow-hidden bg-gray-50/50">
      {/* Sidebar: Syllabus Map (Fixed Left) */}
      <aside className="w-[300px] shrink-0 border-r border-border bg-white/50 backdrop-blur-sm flex flex-col h-full">
        <div className="p-4 border-b border-border/50 bg-white/80 backdrop-blur sticky top-0 z-10 flex items-center justify-between">
          <div>
            <h2 className="font-display font-medium text-lg text-gray-900">
              Syllabus Map
            </h2>
            {!!planData?.plan_ir?.course_id && (
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {/* Could show term here if available in context */}
              </span>
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
          <SyllabusBrowser
            courseId={courseIdToCheck}
            term={termToCheck}
            selectedSessionId={selectedSession?.session_id}
            isEditable={false}
            onSessionSelect={handleSessionSelect}
            // Edit handlers no longer needed here as isEditable is false, but keeping them harmless or remove?
            // Removing them to cleaner code since they are dead code here.
            // Actually, keep them as undefined or no-ops if required by type?
            // The prop interface has them as optional. So I can remove them.
            onEditWeek={(weekId, topic) =>
              setEditState({ type: "WEEK", weekId, currentTopic: topic })
            }
            onAddDay={(weekId, _weekNumber) =>
              setEditState({ type: "ADD_DAY", weekId })
            }
            onEditDay={(day) => setEditState({ type: "EDIT_DAY", day })}
            onDeleteDay={(dayId) => deleteDay.mutate(dayId)}
          />
        </div>
      </aside>

      {/* Main Content Area (Scrollable Right) */}
      <main className="flex-1 overflow-y-auto min-w-0">
        <div className="max-w-[1600px] mx-auto p-6 lg:p-8 space-y-6 lg:space-y-8">
          {/* Header Section */}
          <header className="flex flex-col gap-1">
            <div className="flex items-center gap-3 mb-2">
              <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-wider">
                Phase 1
              </span>
            </div>
            <h1 className="text-3xl font-display font-semibold text-gray-900 tracking-tight">
              Lesson Plan Generator
            </h1>
            <p className="text-gray-500">
              Select a unit from the sidebar to configure and generate your
              lesson plan.
            </p>
          </header>

          <WorkspaceBanner />

          {/* Split View: Form and Output */}
          <div className="flex gap-6 items-start">
            {/* Form Column (Narrower) */}
            <div className="flex-1 basis-1/2">
              <div className="sticky top-8">
                {latestPlan && !forceNew && !planData ? (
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
                            router.replace(
                              `/teacher/lesson-plan/${data.plan_id}`
                            );
                          },
                        }
                      );
                    }}
                    isGenerating={isGenerating}
                    selectedSession={selectedSession}
                  />
                )}
              </div>
            </div>

            {/* Output Column (Wider) */}
            <div className="flex-1 basis-1/2">
              <div className="min-h-[600px] rounded-2xl border border-border border-dashed bg-white/50 flex flex-col relative overflow-hidden">
                {/* If no data, show placeholder, else show output component */}
                {!planData && !isGenerating ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 text-muted-foreground">
                    <div className="w-16 h-16 rounded-2xl bg-gray-100 border border-gray-200 flex items-center justify-center mb-4 transform rotate-3">
                      <svg
                        className="text-gray-400"
                        xmlns="http://www.w3.org/2000/svg"
                        width="32"
                        height="32"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                        <polyline points="10 9 9 9 8 9" />
                      </svg>
                    </div>
                    <h3 className="font-medium text-gray-900 mb-1">
                      Lesson Preview
                    </h3>
                    <p className="text-sm max-w-xs mx-auto">
                      Generated content will appear here after you select a
                      topic and click generate.
                    </p>
                  </div>
                ) : (
                  <div className="h-full bg-white">
                    <GeneratorOutput
                      planData={planData}
                      compileJob={compileJob}
                      isStreamConnected={isStreamConnected}
                      isApproving={isApproving}
                      isCompiling={isCompiling}
                      onApprove={(id) => approve(id)}
                      onCompile={(id) => compile({ versionId: id })}
                      onRegenerate={handleRegenerate}
                      compiledPackId={compiledPackId}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Edit Modals */}
      {editState?.type === "WEEK" && (
        <EditWeekModal
          isOpen={true}
          onClose={() => setEditState(null)}
          weekId={editState.weekId!}
          currentTopic={editState.currentTopic!}
        />
      )}

      {(editState?.type === "ADD_DAY" || editState?.type === "EDIT_DAY") && (
        <EditDayModal
          isOpen={true}
          onClose={() => setEditState(null)}
          mode={editState.type === "ADD_DAY" ? "ADD" : "EDIT"}
          weekId={editState.weekId}
          day={editState.day}
        />
      )}
    </div>
  );
}
