import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect, type Option } from "@/shared/components/ui/option-select";
import { useSearchParams } from "@/shared/router";

import { LEARNER_DIRECTORY_COLUMNS } from "../components/learnerDirectoryColumns";
import { directoryLede, filterOptions, fromFilterValue, toFilterValue } from "../lib/directoryFilters";
import { useResearchLearnerDirectory } from "../hooks/useResearchLearnerDirectory";

function FilterSelect({
  label,
  minWidth,
  options,
  chosen,
  onChoose,
}: {
  label: string;
  minWidth: string;
  options: Option[];
  chosen: string;
  onChoose: (value: string) => void;
}) {
  const select = {
    "aria-label": label,
    className: `w-auto ${minWidth}`,
    size: "sm",
    options,
    value: toFilterValue(chosen),
    onValueChange: (value: string) => onChoose(fromFilterValue(value)),
  } as const;
  return <OptionSelect {...select} />;
}

function LearnerFilters({ directory }: { directory: ReturnType<typeof useResearchLearnerDirectory> }) {
  const schoolOptions = filterOptions("All schools", directory.schoolsQuery.data, (school) => ({
    value: school.id,
    label: school.name,
  }));
  const workspaceOptions = filterOptions("All workspaces", directory.workspaces, (workspace) => ({
    value: workspace.teacher_workspace_id,
    label: workspace.workspace_name,
  }));
  const classOptions = filterOptions("All classes", directory.classes, (item) => ({ value: item.id, label: item.name }));
  return (
    <>
      <FilterSelect
        label="School"
        minWidth="min-w-48"
        options={schoolOptions}
        chosen={directory.schoolId}
        onChoose={directory.chooseSchool}
      />
      <FilterSelect
        label="Workspace"
        minWidth="min-w-48"
        options={workspaceOptions}
        chosen={directory.selectedWorkspaceId}
        onChoose={directory.chooseWorkspace}
      />
      <FilterSelect
        label="Class"
        minWidth="min-w-40"
        options={classOptions}
        chosen={directory.classId}
        onChoose={directory.chooseClass}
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

  const lede = directoryLede(total, experimentContextQuery.data?.experiment_code);

  return (
    <ListPage
      header={<PageHeader title="All learners" lede={lede} />}
      toolbar={<LearnerFilters directory={directory} />}
    >
      <DataTable label="Learners" columns={LEARNER_DIRECTORY_COLUMNS} view={view} getRowId={(learner) => learner.student_id} />
      <DataTablePager page={directory.page} pageSize={PAGE_SIZE} total={total} onPage={directory.setPage} />
    </ListPage>
  );
}
