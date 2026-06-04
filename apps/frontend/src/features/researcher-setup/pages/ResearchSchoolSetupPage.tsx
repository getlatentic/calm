"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Card } from "@/shared/components/ui/Card";

import { SchoolDetailsForm } from "../components/SchoolDetailsForm";
import {
  useCreateResearchSchool,
  useResearchSchools,
  useSchoolSetupCatalog,
} from "../hooks/useSchoolSetup";

/** Renders the researcher school directory and school creation entrypoint. */
export function ResearchSchoolSetupPage() {
  const router = useRouter();
  const schoolsQuery = useResearchSchools();
  const catalogQuery = useSchoolSetupCatalog();
  const createSchool = useCreateResearchSchool();
  const schools = schoolsQuery.data ?? [];

  return (
    <main className="flex w-full flex-col gap-6 py-8">
      <header className="max-w-3xl space-y-3">
        <div className="inline-flex rounded-none bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
          School setup
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Manage research schools before running experiments.
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          Create a school here, then open that school to manage details, workspaces, and learners.
        </p>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link href="/research/learners" className="text-[color:var(--accent-deep)] hover:underline">
            All learners →
          </Link>
          <Link
            href="/research/experiments/new"
            className="text-[color:var(--accent-deep)] hover:underline"
          >
            New baseline experiment →
          </Link>
        </div>
      </header>

      <Card variant="glass" padding="lg" className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Add school
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
              Create the next school in the study
            </h2>
          </div>
          <SchoolDetailsForm
            catalog={catalogQuery.data}
            initialValues={{
              name: "",
              school_code: "",
              default_academic_year: "",
              current_term: "",
            }}
            isLoading={createSchool.isPending}
            submitLabel="Create school"
            onSubmit={async (values) => {
              const school = await createSchool.mutateAsync(values);
              router.push(`/research/setup/${school.id}?tab=details`);
            }}
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Directory
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
                Current schools
              </h2>
            </div>
            <span className="text-sm text-[color:var(--muted)]">{schools.length} schools</span>
          </div>

          {schools.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[color:var(--line)] bg-(--surface) p-8 text-center">
              <h3 className="text-lg font-semibold text-[color:var(--ink)]">No schools yet.</h3>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                Create the first school, then continue into its setup page.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {schools.map((school) => (
                <Link
                  key={school.id}
                  href={`/research/setup/${school.id}?tab=details`}
                  className="rounded-3xl border border-[color:var(--line)] bg-(--surface) p-4 transition hover:border-[color:var(--accent)]"
                >
                  <p className="font-semibold text-[color:var(--ink)]">
                    {school.name} ({school.school_code})
                  </p>
                  <p className="mt-1 text-sm text-[color:var(--muted)]">
                    {school.current_term ?? "No current term"} ·{" "}
                    {school.default_academic_year ?? "No academic year"}
                  </p>
                  <p className="mt-3 text-xs text-[color:var(--muted)]">
                    {school.class_count} classes · {school.workspace_count} workspaces
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </Card>
    </main>
  );
}
