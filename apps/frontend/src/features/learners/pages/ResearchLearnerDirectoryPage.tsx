import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { useSearchParams } from "@/shared/router";

import { LEARNER_DIRECTORY_COLUMNS } from "../components/learnerDirectoryColumns";
import { useResearchLearnerDirectory } from "../hooks/useResearchLearnerDirectory";

// A Select item cannot carry an empty value, so "no filter" uses this one.
const ALL = "all";
const fromAll = (value: string) => (value === ALL ? "" : value);

/** ``/admin/learners``: every learner across schools, filterable. A teacher's class roster lives in their workspace. */
export function ResearchLearnerDirectoryPage() {
  const searchParams = useSearchParams();
  const directory = useResearchLearnerDirectory({
    experimentId: searchParams.get("experimentId"),
    workspaceId: searchParams.get("workspaceId"),
  });
  const { learnersQuery, experimentContextQuery } = directory;
  const total = learnersQuery.data?.total ?? 0;
  const view = tableView(
    { isLoading: learnersQuery.isLoading, isError: learnersQuery.isError, rows: learnersQuery.data?.items },
    { empty: "No learners match these filters.", error: "The learners did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <AdminPageHeader
          title="All learners"
          lede={`${total} ${total === 1 ? "learner" : "learners"} across every school${
            experimentContextQuery.data ? `, in ${experimentContextQuery.data.experiment_code}` : ""
          }.`}
        />
      }
      toolbar={<LearnerFilters directory={directory} />}
    >
      <DataTable label="Learners" columns={LEARNER_DIRECTORY_COLUMNS} view={view} getRowId={(learner) => learner.student_id} />
      <DataTablePager page={directory.page} pageSize={PAGE_SIZE} total={total} onPage={directory.setPage} />
    </ListPage>
  );
}

function LearnerFilters({ directory }: { directory: ReturnType<typeof useResearchLearnerDirectory> }) {
  return (
    <>
      <OptionSelect
        aria-label="School"
        className="w-auto min-w-48"
        size="sm"
        options={[
          { value: ALL, label: "All schools" },
          ...(directory.schoolsQuery.data ?? []).map((school) => ({
            value: school.id,
            label: `${school.name} (${school.school_code})`,
          })),
        ]}
        value={directory.schoolId || ALL}
        onValueChange={(value) => directory.chooseSchool(fromAll(value))}
      />
      <OptionSelect
        aria-label="Workspace"
        className="w-auto min-w-48"
        size="sm"
        options={[
          { value: ALL, label: "All workspaces" },
          ...directory.workspaces.map((workspace) => ({
            value: workspace.teacher_workspace_id,
            label: workspace.workspace_name,
          })),
        ]}
        value={directory.selectedWorkspaceId || ALL}
        onValueChange={(value) => directory.chooseWorkspace(fromAll(value))}
      />
      <OptionSelect
        aria-label="Class"
        className="w-auto min-w-40"
        size="sm"
        options={[{ value: ALL, label: "All classes" }, ...directory.classes.map((item) => ({ value: item.id, label: item.name }))]}
        value={directory.classId || ALL}
        onValueChange={(value) => directory.chooseClass(fromAll(value))}
      />
      <Input
        aria-label="Year"
        placeholder="Year"
        className="h-8 w-28"
        value={directory.grade}
        onChange={(event) => directory.chooseGrade(event.target.value)}
      />
    </>
  );
}
