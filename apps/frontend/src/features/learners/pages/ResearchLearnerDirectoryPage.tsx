import { useSearchParams } from "@/shared/router";

import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { PAGE_SIZE } from "@/shared/api/page";
import { TablePager } from "@/shared/components/ui/table-pager";

import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { useResearchLearnerDirectory } from "../hooks/useResearchLearnerDirectory";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

// A Select item cannot carry an empty value, so "no filter" uses this one.
const ALL = "all";
const fromAll = (value: string) => (value === ALL ? "" : value);

/** ``/admin/learners``: every learner across schools, filterable. A teacher's class roster lives in their workspace. */
export function ResearchLearnerDirectoryPage() {
  const searchParams = useSearchParams();
  const {
    schoolId,
    setSchoolId,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    classId,
    setClassId,
    grade,
    setGrade,
    schoolsQuery,
    experimentContextQuery,
    workspaces,
    classes,
    learnersQuery,
    page,
    setPage,
  } = useResearchLearnerDirectory({
    experimentId: searchParams.get("experimentId"),
    workspaceId: searchParams.get("workspaceId"),
  });

  const total = learnersQuery.data?.total ?? 0;
  const learners = learnersQuery.data?.data ?? [];

  return (
    <main className="flex w-full flex-col gap-6">
      <AdminPageHeader
        title="All learners"
        lede={`${total} ${total === 1 ? "learner" : "learners"} across every school${
          experimentContextQuery.data ? `, in ${experimentContextQuery.data.experiment_code}` : ""
        }.`}
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <OptionSelect
          aria-label="School"
          options={[
            { value: ALL, label: "All schools" },
            ...(schoolsQuery.data ?? []).map((school) => ({
              value: school.id,
              label: `${school.name} (${school.school_code})`,
            })),
          ]}
          value={schoolId || ALL}
          onValueChange={(value) => setSchoolId(fromAll(value))}
        />
        <OptionSelect
          aria-label="Workspace"
          options={[
            { value: ALL, label: "All workspaces" },
            ...workspaces.map((workspace) => ({
              value: workspace.teacher_workspace_id,
              label: workspace.workspace_name,
            })),
          ]}
          value={selectedWorkspaceId || ALL}
          onValueChange={(value) => setSelectedWorkspaceId(fromAll(value))}
        />
        <OptionSelect
          aria-label="Class"
          options={[
            { value: ALL, label: "All classes" },
            ...classes.map((item) => ({ value: item.id, label: item.name })),
          ]}
          value={classId || ALL}
          onValueChange={(value) => setClassId(fromAll(value))}
        />
        <Input aria-label="Year" placeholder="Year" value={grade} onChange={(e) => setGrade(e.target.value)} />
      </div>

      {learnersQuery.isLoading ? (
        <p className="text-sm text-(--ink-2)">Loading learners…</p>
      ) : learners.length === 0 ? (
        <p className="text-sm text-(--ink-2)">No learners match these filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Student ID</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Year</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {learners.map((learner) => (
                <TableRow key={learner.student_id}>
                  <TableHead scope="row" className="align-top font-medium whitespace-normal text-(--ink)">
                    {learner.full_name}
                  </TableHead>
                  <TableCell className="text-(--ink-2)">{learner.sign_in_id ?? "No sign-in"}</TableCell>
                  <TableCell className="text-(--ink-2)">{learner.class_name ?? "No class"}</TableCell>
                  <TableCell className="text-(--ink-2)">{learner.grade}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <TablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </main>
  );
}
