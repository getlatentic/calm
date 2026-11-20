import { Link } from "@/shared/router";

import { Card, CardContent } from "@/shared/components/ui/card";

import { SchoolDetailsForm } from "../components/SchoolDetailsForm";
import { SchoolLearnersTab } from "../components/SchoolLearnersTab";
import { SchoolSetupProgress } from "../components/SchoolSetupProgress";
import { SchoolSetupTabs } from "../components/SchoolSetupTabs";
import { SchoolWorkspacesTab } from "../components/SchoolWorkspacesTab";
import {
  useResearchSchool,
  useSchoolSetupCatalog,
  useSchoolSetupWorkspaces,
  useUpdateResearchSchool,
  useCreateSchoolSetupWorkspace,
} from "../hooks/useSchoolSetup";
import type { SchoolSetupTab } from "../types";
import { buttonVariants } from "@/shared/components/ui/button";

type ResearchSchoolSetupDetailPageProps = {
  schoolId: string;
  section?: SchoolSetupTab;
};

/** Renders one section of the selected-school setup, driven by the path segment. */
export function ResearchSchoolSetupDetailPage({
  schoolId,
  section = "details",
}: ResearchSchoolSetupDetailPageProps) {
  const activeTab = section;
  const schoolQuery = useResearchSchool(schoolId);
  const catalogQuery = useSchoolSetupCatalog();
  const workspacesQuery = useSchoolSetupWorkspaces(schoolId);
  const updateSchool = useUpdateResearchSchool(schoolId);
  const createWorkspace = useCreateSchoolSetupWorkspace();
  const school = schoolQuery.data;

  if (schoolQuery.isLoading) {
    return (
      <main className="w-full py-8">
        <p className="text-sm text-muted-foreground">Loading school setup…</p>
      </main>
    );
  }

  if (schoolQuery.isError || !school) {
    return (
      <main className="w-full py-8">
        <Card><CardContent>
          <h1 className="text-2xl font-semibold text-foreground">School not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The selected school could not be loaded.
          </p>
          <Link
            className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
            href="/admin/schools"
          >
            Back to school directory
          </Link>
        </CardContent></Card>
      </main>
    );
  }

  return (
    <main className="flex w-full flex-col gap-6 py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            Selected school
          </div>
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-foreground">
              {school.name}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{school.school_code}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            className="rounded-none border border-border px-4 py-2 text-sm font-semibold text-foreground hover:border-primary"
            href="/admin/schools"
          >
            School directory
          </Link>
          <Link
            className={buttonVariants()}
            href={`/research/experiments/new?schoolId=${school.id}`}
          >
            Create experiment
          </Link>
        </div>
      </header>

      <SchoolSetupProgress schoolId={school.id} workspaceCount={school.workspace_count} />

      <SchoolSetupTabs activeTab={activeTab} schoolId={school.id} />

      {activeTab === "details" && (
        <Card><CardContent className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Details
            </p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">
              Update school metadata used across experiments
            </h2>
          </div>
          <SchoolDetailsForm
            initialValues={{
              name: school.name,
              school_code: school.school_code,
            }}
            isLoading={updateSchool.isPending}
            submitLabel="Save details"
            onSubmit={(values) => updateSchool.mutateAsync(values).then(() => undefined)}
          />
        </CardContent></Card>
      )}

      {activeTab === "classes" && (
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
