import type { ReactElement } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";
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
  actions: {
    createWorkspace: ReturnType<typeof useCreateSchoolSetupWorkspace>;
    updateSchool: ReturnType<typeof useUpdateResearchSchool>;
  };
  catalog?: SchoolSetupCatalog;
  school: ResearchSchool;
  tab: SchoolSetupTab;
  workspaces: SchoolSetupWorkspace[];
};

function SchoolSetupSection({ school, tab, catalog, workspaces, actions }: SchoolSetupContentProps): ReactElement {
  const { updateSchool, createWorkspace } = actions;
  switch (tab) {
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
    case "details":
      return (
        <SetupPanel eyebrow="Details" spacing={4} title="Update school metadata used across experiments">
          <SchoolDetailsForm
            initialValues={{ name: school.name }}
            isLoading={updateSchool.isPending}
            submitLabel="Save details"
            onSubmit={(values) => updateSchool.mutateAsync(values).then(() => undefined)}
          />
        </SetupPanel>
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
        actions={
          <>
            <OutlineLink href="/admin/schools">School directory</OutlineLink>
            <Link className={buttonVariants()} href={`/research/experiments/new?schoolId=${school.id}`}>
              Create experiment
            </Link>
          </>
        }
        eyebrow="Selected school"
        title={school.name}
      />

      <SchoolSetupProgress schoolId={school.id} workspaceCount={school.workspace_count} />

      <SchoolSetupTabs activeTab={tab} schoolId={school.id} />

      <SchoolSetupSection
        actions={actions}
        catalog={catalog}
        school={school}
        tab={tab}
        workspaces={workspaces}
      />
    </SetupPageLayout>
  );
}
