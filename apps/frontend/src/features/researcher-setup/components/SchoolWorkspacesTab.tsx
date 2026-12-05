import { workspaceLines } from "../lib/setupViews";
import { SchoolSetupCatalog, SchoolSetupWorkspace } from "../types";
import { AddTeacherForm } from "./AddTeacherForm";
import { SchoolWorkspaceForm } from "./SchoolWorkspaceForm";
import { Muted, RecordCard, SetupList, SetupPanel, SetupStep } from "./SetupParts";

type SchoolWorkspacesTabProps = {
  catalog?: SchoolSetupCatalog;
  isLoading: boolean;
  onCreate: (
    values: {
      academic_year: string;
      class_name: string;
      grade_level_name: string;
      subject_code: string;
      teacher_id: string;
      term: string;
    }
  ) => Promise<void>;
  workspaces: SchoolSetupWorkspace[];
};

/** Renders the workspace management tab for a selected school. */
export function SchoolWorkspacesTab({
  catalog,
  isLoading,
  workspaces,
  onCreate,
}: SchoolWorkspacesTabProps) {
  const hasNoWorkspaces = workspaces.length === 0;
  return (
    <SetupPanel
      eyebrow="Classes & teachers"
      spacing={5}
      title="Set up a class: add its teacher, then create the class workspace"
    >
      <SetupStep
        divided
        note="Add the teacher first if they're not in the list below — their login code is how they sign in to author and freeze their lesson plans."
        title="Step 1 · Onboard the teacher"
      >
        <AddTeacherForm />
      </SetupStep>
      <SetupStep
        note="Name the class and attach its subject, term, and the teacher you added above."
        title="Step 2 · Create the class workspace"
      >
        <SchoolWorkspaceForm catalog={catalog} isLoading={isLoading} onSubmit={onCreate} />
      </SetupStep>
      <SetupList title="Existing workspaces">
        {hasNoWorkspaces && <Muted>No workspaces have been created for this school yet.</Muted>}
        {workspaces.map((workspace) => (
          <RecordCard key={workspace.workspace_id} lines={workspaceLines(workspace)} title={workspace.workspace_name} />
        ))}
      </SetupList>
    </SetupPanel>
  );
}
