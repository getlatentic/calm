import type { ReactElement } from "react";

import { assertNever } from "@/shared/lib/assertNever";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { useCreateSchoolSetupWorkspace, useUpdateResearchSchool } from "../hooks/useSchoolSetup";
import type { ResearchSchool, SchoolSetupCatalog, SchoolSetupTab, SchoolSetupWorkspace } from "../types";
import { SchoolDetailsForm } from "./SchoolDetailsForm";
import { SchoolLearnersTab } from "./SchoolLearnersTab";
import { SchoolSetupProgress } from "./SchoolSetupProgress";
import { SchoolSetupTabs } from "./SchoolSetupTabs";
import { SchoolWorkspacesTab } from "./SchoolWorkspacesTab";
import { OutlineLink, SetupPageHeader, SetupPageLayout, SetupPanel } from "./SetupParts";

type SchoolSetupContentProps = {
  school: ResearchSchool;
  tab: SchoolSetupTab;
  catalog?: SchoolSetupCatalog;
  workspaces: SchoolSetupWorkspace[];
  actions: {
    updateSchool: ReturnType<typeof useUpdateResearchSchool>;
    createWorkspace: ReturnType<typeof useCreateSchoolSetupWorkspace>;
  };
};

function SchoolSetupSection({ school, tab, catalog, workspaces, actions }: SchoolSetupContentProps): ReactElement {
  const { updateSchool, createWorkspace } = actions;
  switch (tab) {
    case "details":
      return (
        <SetupPanel eyebrow="Details" title="Update school metadata used across experiments" spacing={4}>
          <SchoolDetailsForm
            initialValues={{ name: school.name }}
            isLoading={updateSchool.isPending}
            submitLabel="Save details"
            onSubmit={(values) => updateSchool.mutateAsync(values).then(() => undefined)}
          />
        </SetupPanel>
      );
    case "classes":
      return (
        <SchoolWorkspacesTab
          catalog={catalog}
          isLoading={createWorkspace.isPending}
          workspaces={workspaces}
          onCreate={(values) =>
            createWorkspace.mutateAsync({ ...values, school_id: school.id }).then(() => undefined)
          }
        />
      );
    case "learners":
      return <SchoolLearnersTab schoolId={school.id} />;
    default:
      return assertNever(tab);
  }
}

/** A selected school: its name, the setup steps, and the open tab. */
export function SchoolSetupContent({ school, tab, catalog, workspaces, actions }: SchoolSetupContentProps) {
  return (
    <SetupPageLayout>
      <SetupPageHeader
        eyebrow="Selected school"
        title={school.name}
        actions={
          <>
            <OutlineLink href="/admin/schools">School directory</OutlineLink>
            <Link className={buttonVariants()} href={`/research/experiments/new?schoolId=${school.id}`}>
              Create experiment
            </Link>
          </>
        }
      />

      <SchoolSetupProgress schoolId={school.id} workspaceCount={school.workspace_count} />

      <SchoolSetupTabs activeTab={tab} schoolId={school.id} />

      <SchoolSetupSection
        school={school}
        tab={tab}
        catalog={catalog}
        workspaces={workspaces}
        actions={actions}
      />
    </SetupPageLayout>
  );
}
