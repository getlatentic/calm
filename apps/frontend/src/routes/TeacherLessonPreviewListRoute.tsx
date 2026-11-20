import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { ReviewBasePackButton } from "@/features/pack-review/components/ReviewBasePackButton";
import { apiFetch } from "@/shared/api/client";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Picker } from "@/shared/components/ui/Picker";
import { Link } from "@/shared/router";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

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

const ALL = "all";

/** A filter's options: "all" first, then each value as its own label. */
const filterOptions = (allLabel: string, values: { value: string; label: string }[]) => [
  { value: ALL, label: allLabel },
  ...values,
];

const asOption = (value: string) => ({ value, label: value });

const GRADE_OPTIONS = filterOptions("All grades", ["SS1"].map(asOption));
const SUBJECT_OPTIONS = filterOptions(
  "All subjects",
  ["Mathematics (General)", "Mathematics (Further)"].map(asOption)
);
const TERM_OPTIONS = filterOptions(
  "All terms",
  ["First Term", "Second Term", "Third Term"].map(asOption)
);
const WEEK_OPTIONS = filterOptions(
  "All weeks",
  Array.from({ length: 13 }, (_, index) => ({
    value: String(index + 1),
    label: `Week ${index + 1}`,
  }))
);

/** `/app/lesson-preview` — moved verbatim from the Next page
 *  module (route-layer component; composes pack-review + shared api). */
export function TeacherLessonPreviewListRoute() {
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [term, setTerm] = useState("");
  const [week, setWeek] = useState("");
  const [pageIndex, setPageIndex] = useState(0);

  const track = useMemo(
    () => (subject ? (subject.includes("Further") ? "Further" : "General") : ""),
    [subject]
  );

  const planVersionsQuery = useQuery({
    queryKey: ["lessonPreviewPlanVersions", subject, term, week, grade, track],
    queryFn: () => {
      const params = new URLSearchParams();
      if (subject) params.set("subject", subject);
      if (track) params.set("track", track);
      if (grade) params.set("grade", grade);
      if (term) params.set("term", term);
      if (week) params.set("week", week);
      const query = params.toString();
      return apiFetch<PlanVersionSummary[]>(`/artefacts/lesson-plans${query ? `?${query}` : ""}`);
    },
  });

  const compiledVersions = useMemo(
    () => planVersionsQuery.data?.filter((version) => version.artefact_id) ?? [],
    [planVersionsQuery.data]
  );

  const filterSetter = (set: (value: string) => void) => (next: string) => {
    set(next === ALL ? "" : next);
    setPageIndex(0);
  };

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(compiledVersions.length / pageSize));
  const pageStart = pageIndex * pageSize;
  const pageRows = compiledVersions.slice(pageStart, pageStart + pageSize);

  return (
    <main className="page">
      <header className="generator__header animate-fade-up">
        <div>
          <div className="pill">Phase 2 · Lesson Preview</div>
          <h1>Preview compiled lesson steps.</h1>
          <p>Filter by grade, subject, term, or week to review a compiled pack.</p>
        </div>
      </header>

      <section className="panel animate-fade-up delay-1">
        <div className="panel__title">
          <h2>Compiled Lessons</h2>
          <span>Preview a compiled pack for the selected filters.</span>
        </div>
        <div className="flex flex-col rounded-2xl border border-dashed border-(--line) bg-(--surface) p-4">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Filters
          </div>
          <div className="grid gap-3 lg:grid-cols-4">
            <Picker
              label="Class"
              onChange={filterSetter(setGrade)}
              options={GRADE_OPTIONS}
              stacked
              value={grade || ALL}
            />
            <Picker
              label="Subject"
              onChange={filterSetter(setSubject)}
              options={SUBJECT_OPTIONS}
              stacked
              value={subject || ALL}
            />
            <Picker
              label="Term"
              onChange={filterSetter(setTerm)}
              options={TERM_OPTIONS}
              stacked
              value={term || ALL}
            />
            <Picker
              label="Week"
              onChange={filterSetter(setWeek)}
              options={WEEK_OPTIONS}
              stacked
              value={week || ALL}
            />
          </div>
        </div>
        {planVersionsQuery.isLoading && <p className="hint">Loading packs…</p>}
        {planVersionsQuery.isError && <p className="hint error">Failed to load packs.</p>}
        {!planVersionsQuery.isLoading && compiledVersions.length === 0 && (
          <div className="empty-state">
            <h3>No compiled packs yet.</h3>
            <p>Compile a pack in Lesson Plan to preview it here.</p>
          </div>
        )}
        {pageRows.length > 0 && (
          <div className="overflow-x-auto">
            <Table className="w-full border-separate border-spacing-y-3 text-left text-sm">
              <TableHeader className="text-(--muted)">
                <TableRow>
                  <TableHead className="px-4">Lesson</TableHead>
                  <TableHead className="px-4">Week/Day</TableHead>
                  <TableHead className="px-4">Status</TableHead>
                  <TableHead className="px-4">Pack</TableHead>
                  <TableHead className="px-4">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((version) => (
                  <TableRow
                    key={version.version_id}
                    className="rounded-2xl bg-(--surface)"
                  >
                    <TableCell className="px-4 py-3">
                      <div className="font-semibold">
                        {version.subtopic ?? version.session_id}
                      </div>
                      <div className="text-xs text-(--muted)">
                        {version.topic ?? "Lesson"}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-(--muted)">
                      Week {version.week ?? "?"} · Day {version.day_index ?? "?"}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <span className={`status-pill ${version.status}`}>
                        {version.status.toUpperCase()}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-(--muted)">
                      {version.artefact_id ?? "—"}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {version.artefact_id && (
                          <Link
                            className={buttonVariants({ variant: "ghost", size: "sm" })}
                            href={`/app/lesson-preview/${version.artefact_id}`}
                          >
                            Preview
                          </Link>
                        )}
                        <ReviewBasePackButton planVersionId={version.version_id} />
                        <Link
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                          href={`/app/diagnostics/${version.version_id}`}
                        >
                          Review assessment
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {compiledVersions.length > pageSize && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-(--muted)">
              Page {pageIndex + 1} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPageIndex((prev) => Math.max(prev - 1, 0))}
                disabled={pageIndex === 0}
              >
                Previous
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPageIndex((prev) => Math.min(prev + 1, totalPages - 1))}
                disabled={pageIndex >= totalPages - 1}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
