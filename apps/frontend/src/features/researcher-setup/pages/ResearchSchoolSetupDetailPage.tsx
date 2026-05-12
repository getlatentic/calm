"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Card } from "@/shared/components/ui/Card";

import { SchoolDetailsForm } from "../components/SchoolDetailsForm";
import { SchoolLearnersTab } from "../components/SchoolLearnersTab";
import { SchoolSetupTabs } from "../components/SchoolSetupTabs";
import { SchoolWorkspacesTab } from "../components/SchoolWorkspacesTab";
import {
  useResearchSchool,
  useSchoolSetupCatalog,
  useSchoolSetupWorkspaces,
  useUpdateResearchSchool,
  useCreateSchoolSetupWorkspace,
} from "../hooks/useSchoolSetup";
import { resolveSchoolSetupTab } from "../types";

type ResearchSchoolSetupDetailPageProps = {
  schoolId: string;
};

/** Renders the selected-school setup page with URL-backed tabs. */
export function ResearchSchoolSetupDetailPage({
  schoolId,
}: ResearchSchoolSetupDetailPageProps) {
  const searchParams = useSearchParams();
  const activeTab = resolveSchoolSetupTab(searchParams.get("tab"));
  const schoolQuery = useResearchSchool(schoolId);
  const catalogQuery = useSchoolSetupCatalog();
  const workspacesQuery = useSchoolSetupWorkspaces(schoolId);
  const updateSchool = useUpdateResearchSchool(schoolId);
  const createWorkspace = useCreateSchoolSetupWorkspace();
  const school = schoolQuery.data;

  if (schoolQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <p className="text-sm text-[color:var(--muted)]">Loading school setup…</p>
      </main>
    );
  }

  if (schoolQuery.isError || !school) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <Card padding="lg">
          <h1 className="text-2xl font-semibold text-[color:var(--ink)]">School not found</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            The selected school could not be loaded.
          </p>
          <Link
            className="mt-4 inline-flex text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
            href="/research/setup"
          >
            Back to school directory
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="inline-flex rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
            Selected school
          </div>
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
              {school.name}
            </h1>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              {school.school_code} · {school.current_term ?? "No current term"} ·{" "}
              {school.default_academic_year ?? "No academic year"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            className="rounded-full border border-[color:var(--line)] px-4 py-2 text-sm font-semibold text-[color:var(--ink)] hover:border-[color:var(--accent)]"
            href="/research/setup"
          >
            School directory
          </Link>
          <Link
            className="rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[color:var(--accent-deep)]"
            href={`/research/experiments/new?schoolId=${school.id}`}
          >
            Create experiment
          </Link>
        </div>
      </header>

      <SchoolSetupTabs activeTab={activeTab} schoolId={school.id} />

      {activeTab === "details" && (
        <Card variant="glass" padding="lg" className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
              Details
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
              Update school metadata used across experiments
            </h2>
          </div>
          <SchoolDetailsForm
            catalog={catalogQuery.data}
            initialValues={{
              name: school.name,
              school_code: school.school_code,
              default_academic_year: school.default_academic_year ?? "",
              current_term: school.current_term ?? "",
            }}
            isLoading={updateSchool.isPending}
            submitLabel="Save details"
            onSubmit={(values) => updateSchool.mutateAsync(values).then(() => undefined)}
          />
        </Card>
      )}

      {activeTab === "workspaces" && (
        <SchoolWorkspacesTab
          catalog={catalogQuery.data}
          isLoading={createWorkspace.isPending}
          workspaces={workspacesQuery.data ?? []}
          onCreate={(values) =>
            createWorkspace.mutateAsync({ ...values, school_id: school.id }).then(() => undefined)
          }
        />
      )}

      {activeTab === "learners" && <SchoolLearnersTab schoolId={school.id} />}
    </main>
  );
}
