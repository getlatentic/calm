import type { ReactElement } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import type { SchoolSetupTab } from "../types";

import { SchoolSetupContent } from "../components/SchoolSetupContent";
import { PlainPage, SchoolNotFound } from "../components/SetupParts";
import {
  useCreateSchoolSetupWorkspace,
  useResearchSchool,
  useSchoolSetupCatalog,
  useSchoolSetupWorkspaces,
  useUpdateResearchSchool,
} from "../hooks/useSchoolSetup";
import { resolveSchoolPage } from "../lib/schoolPageView";

type ResearchSchoolSetupDetailPageProps = {
  schoolId: string;
  section?: SchoolSetupTab;
};

/** Renders one section of the selected-school setup, driven by the path segment. */
export function ResearchSchoolSetupDetailPage({
  schoolId,
  section = "details",
}: ResearchSchoolSetupDetailPageProps): ReactElement {
  const schoolQuery = useResearchSchool(schoolId);
  const catalogQuery = useSchoolSetupCatalog();
  const workspacesQuery = useSchoolSetupWorkspaces(schoolId);
  const updateSchool = useUpdateResearchSchool(schoolId);
  const createWorkspace = useCreateSchoolSetupWorkspace();
  const workspaces = workspacesQuery.data ?? [];
  const view = resolveSchoolPage({
    isLoading: schoolQuery.isLoading,
    isError: schoolQuery.isError,
    school: schoolQuery.data,
  });

  switch (view.kind) {
    case "loading":
      return (
        <PlainPage>
          <ContentSkeleton label="Loading school setup" />
        </PlainPage>
      );
    case "notFound":
      return (
        <PlainPage>
          <SchoolNotFound />
        </PlainPage>
      );
    case "school":
      return (
        <SchoolSetupContent
          actions={{ updateSchool, createWorkspace }}
          catalog={catalogQuery.data}
          school={view.school}
          tab={section}
          workspaces={workspaces}
        />
      );
    default:
      return assertNever(view);
  }
}
