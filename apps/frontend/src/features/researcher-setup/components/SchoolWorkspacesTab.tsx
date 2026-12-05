import { SchoolSetupCatalog, SchoolSetupWorkspace } from "../types";
import { AddTeacherForm } from "./AddTeacherForm";
import { SchoolWorkspaceForm } from "./SchoolWorkspaceForm";
import { workspaceLines } from "../lib/setupViews";
import { Muted, RecordCard, SetupList, SetupPanel, SetupStep } from "./SetupParts";

type SchoolWorkspacesTabProps = {
  catalog?: SchoolSetupCatalog;
  isLoading: boolean;
  workspaces: SchoolSetupWorkspace[];
  onCreate: (
    values: {
      class_name: string;
      grade_level_name: string;
      subject_code: string;
      term: string;
      academic_year: string;
      teacher_id: string;
    }
  ) => Promise<void>;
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
      title="Set up a class: add its teacher, then create the class workspace"
      spacing={5}
    >
      <SetupStep
        divided
        title="Step 1 · Onboard the teacher"
        note="Add the teacher first if they're not in the list below — their login code is how they sign in to author and freeze their lesson plans."
      >
        <AddTeacherForm />
      </SetupStep>
      <SetupStep
        title="Step 2 · Create the class workspace"
        note="Name the class and attach its subject, term, and the teacher you added above."
      >
        <SchoolWorkspaceForm catalog={catalog} isLoading={isLoading} onSubmit={onCreate} />
      </SetupStep>
      <SetupList title="Existing workspaces">
        {hasNoWorkspaces && <Muted>No workspaces have been created for this school yet.</Muted>}
        {workspaces.map((workspace) => (
          <RecordCard key={workspace.workspace_id} title={workspace.workspace_name} lines={workspaceLines(workspace)} />
        ))}
      </SetupList>
    </SetupPanel>
  );
}
