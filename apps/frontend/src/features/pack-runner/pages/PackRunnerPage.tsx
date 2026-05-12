"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

import { ContentBlock } from "@/shared/types/lesson-schema";
import { ContentBlockRenderer } from "@/features/lesson-plan/components/renderer/ContentBlockRenderer";

type PackStep = {
  step_id: string;
  type: string;
  title: string;
  estimated_minutes: number;
  blocks: ContentBlock[];
};

type PackManifest = {
  artefact_id: string;
  plan_version_id: string;
  subject: string;
  track: string;
  grade: string;
  term: string;
  week: number;
  topic: string;
  subtopic: string;
  objectives: string[];
  misconceptions?: string[];
  steps: PackStep[];
};

type PackResponse = {
  artefact_id: string;
  plan_version_id: string;
  manifest: PackManifest;
};

type TutorResponse = {
  answer: string;
  citations?: string[];
  refusal?: boolean;
  reason?: string | null;
};

type SessionSummary = {
  session_id: string;
  subject: string;
  track: string;
  grade: string;
  term: string;
  week: number;
  day_index: number;
  subtopic_title?: string;
};

type PlanVersionSummary = {
  plan_id: string;
  version_id: string;
  session_id: string;
  subject: string;
  track: string;
  grade: string;
  term?: string | null;
  week?: number | null;
  day_index?: number | null;
  topic?: string | null;
  subtopic?: string | null;
  status: string;
  artefact_id?: string | null;
};

type PackRunnerPageProps = {
  mode?: "teacher" | "student";
  hideLibrary?: boolean;
  initialPackId?: string | null;
};

export default function PackRunnerPage({
  mode,
  hideLibrary = false,
  initialPackId = null,
}: PackRunnerPageProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isTeacher = mode ? mode === "teacher" : pathname.startsWith("/teacher");
  const [packId, setPackId] = useState("");
  const [pack, setPack] = useState<PackManifest | null>(null);
  const [packPlanVersionId, setPackPlanVersionId] = useState<string | null>(
    null
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [tutorResponse, setTutorResponse] = useState<TutorResponse | null>(
    null
  );
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [helpEnabled, setHelpEnabled] = useState(false);

  const [subject, setSubject] = useState("Mathematics (General)");
  const [grade, setGrade] = useState("SS1");
  const [term, setTerm] = useState("First Term");
  const [week, setWeek] = useState(1);
  const [librarySessionId, setLibrarySessionId] = useState("");

  const currentStep = useMemo(() => pack?.steps[stepIndex], [pack, stepIndex]);
  const track = useMemo(
    () => (subject.includes("Further") ? "Further" : "General"),
    [subject]
  );

  const resetTutorState = useCallback(() => {
    setTutorResponse(null);
    setTutorError(null);
    setQuestion("");
  }, []);

  const loadPack = useCallback(
    async (targetId?: string | null | unknown) => {
      const resolvedId = typeof targetId === "string" ? targetId : packId;
      if (!resolvedId) return;
      setLoading(true);
      setError(null);
      setPackPlanVersionId(null);
      try {
        const response = await apiFetch<PackResponse>(
          `/artefacts/post-class-review-packs/${resolvedId}`
        );
        setPack(response.manifest);
        setPackPlanVersionId(response.plan_version_id ?? null);
        setStepIndex(0);
        resetTutorState();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load pack");
      } finally {
        setLoading(false);
      }
    },
    [packId, resetTutorState]
  );

  const askTutor = async () => {
    if (!pack || !currentStep || !question.trim()) return;
    setTutorLoading(true);
    setTutorError(null);
    try {
      const response = await apiFetch<TutorResponse>("/tutor/query", {
        method: "POST",
        body: JSON.stringify({
          artefact_id: pack.artefact_id,
          step_id: currentStep.step_id,
          question: question.trim(),
        }),
      });
      setTutorResponse(response);
    } catch (err) {
      setTutorError(
        err instanceof Error ? err.message : "Tutor request failed"
      );
    } finally {
      setTutorLoading(false);
    }
  };

  const sessionsQuery = useQuery({
    queryKey: ["packRunnerSessions", subject, term, track, week, grade],
    queryFn: () =>
      apiFetch<SessionSummary[]>(
        `/curriculum/sessions?subject=${encodeURIComponent(
          subject
        )}&track=${track}&grade=${encodeURIComponent(
          grade
        )}&term=${encodeURIComponent(term)}&week=${week}`
      ),
  });

  const effectiveSessionId = useMemo(() => {
    const ids = sessionsQuery.data?.map((session) => session.session_id) ?? [];
    return ids.includes(librarySessionId) ? librarySessionId : "";
  }, [sessionsQuery.data, librarySessionId]);

  const planVersionsQuery = useQuery({
    queryKey: [
      "packRunnerPlanVersions",
      subject,
      term,
      week,
      grade,
      track,
      effectiveSessionId,
    ],
    queryFn: () => {
      const params = new URLSearchParams({
        subject,
        track,
        grade,
        term,
        week: String(week),
      });
      if (effectiveSessionId) {
        params.set("session_id", effectiveSessionId);
      }
      return apiFetch<PlanVersionSummary[]>(
        `/artefacts/lesson-plans?${params.toString()}`
      );
    },
  });

  useEffect(() => {
    const paramId = initialPackId ?? searchParams.get("artefact_id");
    if (paramId) {
      setPackId(paramId);
      loadPack(paramId);
    }
  }, [initialPackId, searchParams, loadPack]);

  const compiledVersions =
    planVersionsQuery.data?.filter((version) => version.artefact_id) ?? [];

  const goPrev = () => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
    resetTutorState();
  };

  const goNext = () => {
    setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
    resetTutorState();
  };

  const totalSteps = pack?.steps.length ?? 0;
  const hasPrev = stepIndex > 0;
  const hasNext = pack ? stepIndex < pack.steps.length - 1 : false;
  const progress = totalSteps
    ? Math.round(((stepIndex + 1) / totalSteps) * 100)
    : 0;

  const stepTagClass = useMemo(() => {
    if (!currentStep?.type) return "pill pill--outline";
    const type = currentStep.type.toLowerCase();
    if (type.includes("practice")) return "pill";
    if (type.includes("example")) return "pill";
    if (type.includes("explain")) return "pill";
    return "pill pill--outline";
  }, [currentStep]);

  return (
    <main className="page pack-runner">
      <header className="generator__header animate-fade-up">
        <div>
          <div className="pill">
            {isTeacher ? "Phase 2 · Lesson Preview" : "Phase 2 · Pack Runner"}
          </div>
          <h1>
            {isTeacher
              ? "Preview the compiled lesson steps."
              : "Run a compiled tutoring pack end-to-end."}
          </h1>
          <p>
            {isTeacher
              ? "Review what students will see before sharing or personalizing packs."
              : "Load a pack manifest and follow the scripted sequence step by step."}
          </p>
        </div>
      </header>

      <section className={hideLibrary ? "grid gap-6" : "pack-runner__grid"}>
        {!hideLibrary && (
          <div className="panel animate-fade-up delay-1">
            <div className="panel__title">
              <h2>{isTeacher ? "Compiled Packs" : "Pack Library"}</h2>
              <span>
                {isTeacher
                  ? "Preview compiled packs before sharing with students."
                  : "Find a compiled pack and load it into the runner."}
              </span>
            </div>
            <div className="field">
              <label>Subject</label>
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              >
                <option value="Mathematics (General)">
                  Mathematics (General)
                </option>
                <option value="Mathematics (Further)">
                  Mathematics (Further)
                </option>
              </select>
            </div>
            <div className="field-grid">
              <div className="field">
                <label>Grade</label>
                <select
                  value={grade}
                  onChange={(event) => setGrade(event.target.value)}
                >
                  <option value="SS1">SS1</option>
                </select>
              </div>
              <div className="field">
                <label>Term</label>
                <select
                  value={term}
                  onChange={(event) => setTerm(event.target.value)}
                >
                  <option value="First Term">First Term</option>
                  <option value="Second Term">Second Term</option>
                  <option value="Third Term">Third Term</option>
                </select>
              </div>
              <div className="field">
                <label>Week</label>
                <select
                  value={week}
                  onChange={(event) => setWeek(Number(event.target.value))}
                >
                  {Array.from({ length: 13 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      Week {index + 1}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Session filter</label>
              <select
                value={effectiveSessionId}
                onChange={(event) => setLibrarySessionId(event.target.value)}
              >
                <option value="">All sessions</option>
                {sessionsQuery.data?.map((session) => (
                  <option key={session.session_id} value={session.session_id}>
                    {`Day ${session.day_index}: ${
                      session.subtopic_title ?? session.session_id
                    }`}
                  </option>
                ))}
              </select>
              {sessionsQuery.isLoading && (
                <p className="hint">Loading sessions…</p>
              )}
              {sessionsQuery.isError && (
                <p className="hint error">Failed to load sessions.</p>
              )}
            </div>

            {planVersionsQuery.isLoading && (
              <p className="hint">Loading packs…</p>
            )}
            {planVersionsQuery.isError && (
              <p className="hint error">Failed to load packs.</p>
            )}

            {compiledVersions.length === 0 && !planVersionsQuery.isLoading && (
              <div className="empty-state">
                <h3>No compiled packs yet.</h3>
                <p>
                  {isTeacher
                    ? "Compile a pack in Lesson Plan, then preview it here."
                    : "Compile a pack in the generator, then load it here."}
                </p>
              </div>
            )}

            <div className="library-list">
              {compiledVersions.map((version) => (
                <article key={version.version_id} className="library-row">
                  <div>
                    <h4>{version.subtopic ?? version.session_id}</h4>
                    <p className="hint">
                      Week {version.week ?? "?"} · Day{" "}
                      {version.day_index ?? "?"} · Version {version.version_id}
                    </p>
                  </div>
                  <div className="library-status">
                    <div className={`status-pill ${version.status}`}>
                      {version.status.toUpperCase()}
                    </div>
                    {version.artefact_id && (
                      <p className="meta-note">Pack {version.artefact_id}</p>
                    )}
                  </div>
                  <div className="library-actions">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => loadPack(version.artefact_id)}
                      disabled={loading}
                    >
                      {isTeacher ? "Preview Pack" : "Load Pack"}
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <details className="details">
              <summary>Manual pack ID (advanced)</summary>
              <div className="field">
                <label>Pack ID</label>
                <input
                  value={packId}
                  onChange={(event) => setPackId(event.target.value)}
                  placeholder="PK-xxxxxxxxxxxx"
                />
              </div>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => loadPack()}
                disabled={loading || !packId}
              >
                {loading ? "Loading…" : "Load Pack"}
              </button>
            </details>

            {error && <p className="hint error">{error}</p>}

            {pack && (
              <div className="pack-meta">
                <div className="meta-card">
                  <span>Subject</span>
                  <strong>{pack.subject}</strong>
                </div>
                <div className="meta-card">
                  <span>Topic</span>
                  <strong>{pack.topic}</strong>
                </div>
                <div className="meta-card">
                  <span>Grade</span>
                  <strong>{pack.grade}</strong>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="panel animate-fade-up delay-2">
          <div className="panel__title">
            <div className="flex justify-between">
              <div className="flex flex-col">
                <h2 className="text-2xl md:text-3xl">
                  {isTeacher
                    ? pack?.topic || pack?.subtopic || "Lesson Preview"
                    : "Step Runner"}
                </h2>
                <span className="py-2">
                  {isTeacher
                    ? "Review the sequence as students will experience it."
                    : "Explanation → example → practice → mastery check."}
                </span>
                {isTeacher && pack && (
                  <div className="flex flex-wrap py-2 gap-2 text-xs text-(--muted)">
                    <span className="rounded-full border border-(--line) px-2 py-1">
                      Subject: {pack.subject}
                    </span>
                    <span className="rounded-full border border-(--line) px-2 py-1">
                      Class: {pack.grade}
                    </span>
                    <span className="rounded-full border border-(--line) px-2 py-1">
                      Term: {pack.term}
                    </span>
                    <span className="rounded-full border border-(--line) px-2 py-1">
                      Week {pack.week}
                    </span>
                  </div>
                )}
              </div>
              {isTeacher && packPlanVersionId && (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    className="btn btn--primary"
                    href={`/teacher/create-post-class-review-pack/${packPlanVersionId}`}
                  >
                    Personalize this lesson
                  </Link>
                </div>
              )}
            </div>
          </div>

          {!pack && (
            <div className="flex flex-col gap-3">
              <p className="hint">
                {isTeacher
                  ? "Select a pack to preview."
                  : "Load a pack to begin."}
              </p>
              {isTeacher && hideLibrary && (
                <Link
                  className="btn btn--ghost w-fit"
                  href="/teacher/lesson-plan?tab=library&view=packs"
                >
                  Go to Pack Library
                </Link>
              )}
            </div>
          )}

          {pack && currentStep && (
            <div className="step-card">
              <div className="h-2 w-full overflow-hidden rounded-full bg-(--line)/40">
                <div
                  className="h-full rounded-full bg-(--accent)"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="step-card__header">
                <div>
                  <span className={stepTagClass}>{currentStep.type}</span>
                  <h3>{currentStep.title}</h3>
                </div>
                <div className="step-meta">
                  Step {stepIndex + 1} of {totalSteps} ·{" "}
                  {currentStep.estimated_minutes} min
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-(--line) bg-white/85 p-4">
                {currentStep.blocks.map((item, index) => (
                  <ContentBlockRenderer
                    key={
                      item.id ||
                      (item as { item_id?: string }).item_id ||
                      `block-${index}`
                    }
                    block={item}
                  />
                ))}
              </div>

              <div className="step-nav">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={goPrev}
                  disabled={!hasPrev}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={goNext}
                  disabled={!hasNext}
                >
                  {hasNext ? "Next" : "Complete"}
                </button>
              </div>

              <div className="tutor-panel">
                <h4>Ask for help (bounded to this step)</h4>
                {!helpEnabled && (
                  <div className="hint">
                    Pack-only mode is active in Phase 2. Help is disabled by
                    default.
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => setHelpEnabled((prev) => !prev)}
                >
                  {helpEnabled
                    ? "Disable Help"
                    : "Enable Help (Phase 4 preview)"}
                </button>
                {helpEnabled && (
                  <>
                    <div className="field">
                      <label>Question</label>
                      <input
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        placeholder="Ask about the current step..."
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={askTutor}
                      disabled={tutorLoading || !question.trim()}
                    >
                      {tutorLoading ? "Thinking…" : "Ask Tutor"}
                    </button>
                    {tutorError && <p className="hint error">{tutorError}</p>}
                    {tutorResponse && (
                      <div className="tutor-response">
                        <p>{tutorResponse.answer}</p>
                        {tutorResponse.citations &&
                          tutorResponse.citations.length > 0 && (
                            <p className="hint">
                              Citations: {tutorResponse.citations.join(", ")}
                            </p>
                          )}
                        {tutorResponse.refusal && tutorResponse.reason && (
                          <p className="hint error">
                            Refusal: {tutorResponse.reason}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
