import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Input } from "@/shared/components/ui/input";
import { type Option, OptionSelect } from "@/shared/components/ui/option-select";
import { useSearchParams } from "@/shared/router";

import { LEARNER_DIRECTORY_COLUMNS } from "../components/learnerDirectoryColumns";
import { useResearchLearnerDirectory } from "../hooks/useResearchLearnerDirectory";
import { directoryLede, filterOptions, fromFilterValue, toFilterValue } from "../lib/directoryFilters";

function FilterSelect({
  label,
  minWidth,
  options,
  chosen,
  onChoose,
}: {
  chosen: string;
  label: string;
  minWidth: string;
  onChoose: (value: string) => void;
  options: Option[];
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
  const classOptions = filterOptions("All classes", directory.classes, (item) => ({
    value: item.id,
    label: item.name,
  }));
  return (
    <>
      <FilterSelect
        chosen={directory.schoolId}
        label="School"
        minWidth="min-w-48"
        options={schoolOptions}
        onChoose={directory.chooseSchool}
      />
      <FilterSelect
        chosen={directory.selectedWorkspaceId}
        label="Workspace"
        minWidth="min-w-48"
        options={workspaceOptions}
        onChoose={directory.chooseWorkspace}
      />
      <FilterSelect
        chosen={directory.classId}
        label="Class"
        minWidth="min-w-40"
        options={classOptions}
        onChoose={directory.chooseClass}
      />
      <Input
        aria-label="Year"
        className="h-8 w-28"
        placeholder="Year"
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
      header={<PageHeader lede={lede} title="All learners" />}
      toolbar={<LearnerFilters directory={directory} />}
    >
      <DataTable
        columns={LEARNER_DIRECTORY_COLUMNS}
        getRowId={(learner) => learner.student_id}
        label="Learners"
        view={view}
      />
      <DataTablePager page={directory.page} pageSize={PAGE_SIZE} total={total} onPage={directory.setPage} />
    </ListPage>
  );
}
