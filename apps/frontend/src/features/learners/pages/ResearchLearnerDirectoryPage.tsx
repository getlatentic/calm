import { useSearchParams } from "@/shared/router";

import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { ROW_HEAD, TABLE, TD, TH } from "@/shared/components/ui/table";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { useResearchLearnerDirectory } from "../hooks/useResearchLearnerDirectory";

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
    track,
    setTrack,
    schoolsQuery,
    experimentContextQuery,
    workspaces,
    classes,
    learnersQuery,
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

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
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
        <Input aria-label="Track" placeholder="Track" value={track} onChange={(e) => setTrack(e.target.value)} />
      </div>

      {learnersQuery.isLoading ? (
        <p className="text-sm text-(--ink-2)">Loading learners…</p>
      ) : learners.length === 0 ? (
        <p className="text-sm text-(--ink-2)">No learners match these filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={TABLE}>
            <thead>
              <tr>
                <th className={TH}>Name</th>
                <th className={TH}>ID</th>
                <th className={TH}>Class</th>
                <th className={TH}>Year · Track</th>
              </tr>
            </thead>
            <tbody>
              {learners.map((learner) => (
                <tr key={learner.student_id}>
                  <th scope="row" className={ROW_HEAD}>
                    {learner.full_name}
                  </th>
                  <td className={`${TD} text-(--ink-2)`}>{learner.code ?? learner.student_id}</td>
                  <td className={`${TD} text-(--ink-2)`}>{learner.class_name ?? "No class"}</td>
                  <td className={`${TD} text-(--ink-2)`}>
                    {learner.grade} · {learner.track}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
