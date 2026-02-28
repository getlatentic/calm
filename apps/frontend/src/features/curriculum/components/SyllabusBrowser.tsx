"use client";

import { useMemo, useState, useEffect } from "react";
import { useSchemeOfWork } from "../hooks/useSchemeOfWork";
import { useCoursePlanStatuses } from "../hooks/useCoursePlanStatuses";
import { useTeacher } from "@/features/personalization/context/TeacherContext";

interface SyllabusBrowserProps {
  courseId?: string;
  term?: string;
  onSessionSelect: (session: {
    term: string;
    week: number;
    session_id: string; // syllabus_day_id
    topic: string;
    sub_topic: string;
    existingPlanId?: string;
  }) => void;
  selectedSessionId?: string;
  isEditable?: boolean;
  onEditWeek?: (weekId: string, topic: string) => void;
  onAddDay?: (weekId: string, weekNumber: number) => void;
  onEditDay?: (day: {
    id: string;
    sub_topic: string;
    description?: string;
    day_number: number;
  }) => void;
  onDeleteDay?: (dayId: string) => void;
}

export const SyllabusBrowser = ({
  courseId,
  term,
  onSessionSelect,
  selectedSessionId,
  isEditable = false,
  onEditWeek,
  onAddDay,
  onEditDay,
  onDeleteDay,
}: SyllabusBrowserProps) => {
  const { currentWorkspace, teacherId } = useTeacher();
  // Default to workspace course if explicit courseId not provided
  const effectiveCourseId = courseId || currentWorkspace?.course_id;
  const effectiveTerm = term || currentWorkspace?.term;
  const { data: scheme, isLoading } = useSchemeOfWork(
    effectiveCourseId,
    effectiveTerm
  );
  const [expandedWeek, setExpandedWeek] = useState<number | null>(1); // Default to week 1

  // Normalize term string for comparison
  const normalizeTerm = (term?: string) => {
    if (!term) return "";
    const t = term.toLowerCase().replace(/\s+/g, "");
    if (t === "firstterm" || t === "1stterm") return "1";
    if (t === "secondterm" || t === "2ndterm") return "2";
    if (t === "thirdterm" || t === "3rdterm") return "3";
    return t;
  };

  // Filter weeks by term if locked by workspace or prop
  const filteredWeeks = useMemo(() => {
    if (!scheme) return [];

    // Strict filtering: If workspace has a term, we only show weeks for that term.
    // If scheme data doesn't match, it returns empty (user prefers deterministic errors over fallbacks).
    if (effectiveTerm) {
      // Normalize comparison to handle "1st Term" vs "First Term"
      if (normalizeTerm(scheme.term) === normalizeTerm(effectiveTerm)) {
        return scheme.weeks;
      }
      // If terms mismatch, return empty to indicate data issue to user
      return [];
    }

    return scheme.weeks;
  }, [scheme, effectiveTerm]);

  // Fetch plan presence for this course/term
  const { data: planStatuses } = useCoursePlanStatuses({
    term: scheme?.term || effectiveTerm,
    teacherId: teacherId || undefined,
  });

  // Map session_id -> plan_id (latest version)
  const existingPlansMap = useMemo(() => {
    if (!planStatuses) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const p of planStatuses) {
      if (p.session_id && !map.has(p.session_id)) {
        map.set(p.session_id, p.plan_id);
      }
    }
    return map;
  }, [planStatuses]);

  // Auto-expand the week containing the selected session
  useEffect(() => {
    if (scheme && selectedSessionId) {
      const weekForSession = scheme.weeks.find((week) =>
        week.days.some((day) => day.id === selectedSessionId)
      );
      if (weekForSession && expandedWeek !== weekForSession.week_number) {
        setExpandedWeek(weekForSession.week_number);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme, selectedSessionId]);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-muted/20 rounded-xl" />
        ))}
      </div>
    );
  }

  if (!scheme || filteredWeeks.length === 0) {
    return (
      <div className="p-8 text-center border-2 border-dashed border-muted rounded-xl text-muted-foreground">
        No curriculum found for this course/term.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 p-1">
        {filteredWeeks.map((week) => {
          const isExpanded = expandedWeek === week.week_number;
          const hasSelectedSession = week.days.some(
            (d) => d.id === selectedSessionId
          );

          return (
            <div
              key={week.id}
              className={`rounded-xl border transition-all duration-300 overflow-hidden ${
                isExpanded || hasSelectedSession
                  ? "bg-white border-accent/20 shadow-md ring-1 ring-accent/5"
                  : "bg-white/40 border-transparent hover:border-border hover:bg-white/80"
              }`}
            >
              {/* Accordion Header */}
              <div
                className="w-full flex items-center justify-between p-4 text-left group/header cursor-pointer"
                onClick={(e) => {
                  // Prevent collapse if clicking edit button
                  if ((e.target as HTMLElement).closest(".edit-btn")) return;
                  setExpandedWeek(isExpanded ? null : week.week_number);
                }}
              >
                <div className="flex items-center gap-4 flex-1">
                  <div
                    className={`h-10 w-10 rounded-lg flex items-center justify-center text-sm font-bold border transition-colors ${
                      isExpanded
                        ? "bg-accent text-white border-accent shadow-sm"
                        : "bg-white text-muted-foreground border-border group-hover/header:border-accent/50 group-hover/header:text-accent"
                    }`}
                  >
                    W{week.week_number}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4
                        className={`font-medium text-sm truncate ${
                          isExpanded
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {week.topic}
                      </h4>
                      {isEditable && onEditWeek && (
                        <button
                          data-testid="week-edit-btn"
                          className="edit-btn opacity-0 group-hover/header:opacity-100 p-1 hover:bg-muted/50 rounded transition-opacity"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditWeek(week.id, week.topic);
                          }}
                        >
                          <PencilIcon className="w-3.5 h-3.5 text-muted-foreground" />
                        </button>
                      )}
                    </div>
                    {!isExpanded && (
                      <p className="text-[10px] text-muted-foreground/70 truncate max-w-[200px]">
                        {week.days.length} units:{" "}
                        {week.days.map((d) => d.sub_topic).join(", ")}
                      </p>
                    )}
                  </div>
                </div>
                <div
                  className={`text-muted-foreground transition-transform duration-300 ml-2 ${
                    isExpanded ? "rotate-180" : ""
                  }`}
                >
                  <ChevronDownIcon className="size-4" />
                </div>
              </div>

              {/* Accordion Content */}
              {(isExpanded || hasSelectedSession) && (
                <div className="px-4 pb-4 space-y-1 animate-in slide-in-from-top-1 duration-200">
                  <div className="h-px w-full bg-linear-to-r from-transparent via-border to-transparent mb-3 opacity-50" />
                  {week.days.map((day) => {
                    const isSelected = day.id === selectedSessionId;
                    const existingPlanId = existingPlansMap.get(day.id);
                    const hasPlan = !!existingPlanId;

                    // Don't show selection style if editable mode, just list
                    // Or keep selection style if we are still selecting?
                    // User might want to select to "Test" it, but editing is primary action?
                    // Let's keep selection behavior but add Floating Actions

                    return (
                      <div
                        key={day.id}
                        data-testid="session-item"
                        onClick={(e) => {
                          // Prevent selection if clicking actions
                          if ((e.target as HTMLElement).closest(".action-btn"))
                            return;

                          // If editing mode, clicking the body opens edit dialog? Or stays as selection?
                          // User said "click on syllabus map... will be to edit"
                          if (isEditable && onEditDay) {
                            onEditDay({
                              id: day.id,
                              sub_topic: day.sub_topic,
                              description: day.description || undefined,
                              day_number: day.day_number,
                            });
                            return;
                          }

                          if (hasPlan) {
                            onSessionSelect({
                              term: scheme.term,
                              week: week.week_number,
                              session_id: day.id,
                              topic: week.topic,
                              sub_topic: day.sub_topic,
                              existingPlanId: existingPlanId,
                            });
                          } else {
                            onSessionSelect({
                              term: scheme.term,
                              week: week.week_number,
                              session_id: day.id,
                              topic: week.topic,
                              sub_topic: day.sub_topic,
                            });
                          }
                        }}
                        className={`group/item relative flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all duration-200 ${
                          isSelected && !isEditable
                            ? "bg-orange-50/80 border-orange-100 shadow-sm"
                            : "bg-transparent border-transparent hover:bg-muted/20 hover:border-border/50"
                        }`}
                      >
                        <div className="mt-1">
                          <div
                            className={`flex items-center justify-center w-4 h-4 rounded-full transition-colors ${
                              hasPlan && !isEditable
                                ? "bg-green-100 text-green-600"
                                : isSelected && !isEditable
                                ? "bg-accent"
                                : "bg-muted-foreground/30"
                            }`}
                          >
                            {hasPlan && !isEditable && (
                              <CheckIcon className="w-2.5 h-2.5" />
                            )}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0 group-hover/item:pr-14 transition-all">
                          <div className="flex items-center gap-2">
                            <p
                              className={`text-sm font-medium truncate ${
                                isSelected && !isEditable
                                  ? "text-accent-deep"
                                  : "text-foreground"
                              }`}
                            >
                              {day.sub_topic}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                            {day.description || "No description available"}
                          </p>
                        </div>

                        {/* Edit Actions */}
                        {isEditable && (
                          <div className="absolute right-2 top-2 opacity-0 group-hover/item:opacity-100 flex items-center gap-1 bg-white/80 backdrop-blur rounded-md border shadow-sm p-0.5 transition-opacity">
                            {onEditDay && (
                              <button
                                className="action-btn p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditDay({
                                    id: day.id,
                                    sub_topic: day.sub_topic,
                                    description: day.description || undefined,
                                    day_number: day.day_number,
                                  });
                                }}
                              >
                                <PencilIcon className="size-3" />
                              </button>
                            )}
                            {onDeleteDay && (
                              <button
                                className="action-btn p-1.5 hover:bg-red-50 rounded text-muted-foreground hover:text-red-600"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (
                                    confirm(
                                      "Are you sure you want to delete this session?"
                                    )
                                  ) {
                                    onDeleteDay(day.id);
                                  }
                                }}
                              >
                                <TrashIcon className="size-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Add Day Button */}
                  {isEditable && onAddDay && (
                    <button
                      className="w-full flex items-center justify-center gap-2 p-2 mt-2 text-xs font-medium text-muted-foreground border border-dashed rounded-lg hover:bg-muted/30 hover:text-foreground hover:border-border transition-colors group/add"
                      onClick={() => onAddDay(week.id, week.week_number)}
                    >
                      <PlusIcon className="size-3 group-hover/add:text-accent" />
                      Add Session to Week {week.week_number}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Simple Icons
const PencilIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    <path d="m15 5 4 4" />
  </svg>
);

const TrashIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M3 6h18" />
    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
  </svg>
);

const PlusIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M5 12h14" />
    <path d="M12 5v14" />
  </svg>
);

const ChevronDownIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const CheckIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
