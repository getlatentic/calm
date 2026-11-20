import { useState } from "react";

import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { useExperiments } from "@/features/experiments/hooks/useExperiments";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { ChangeRoleDialog } from "../components/ChangeRoleDialog";
import { userColumns } from "../components/userColumns";
import { ALL_ROLES, useUserList } from "../hooks/useUsers";
import type { UserSummary } from "../types";
import { CreateUserForm } from "./CreateUserForm";

const ROLE_FILTERS: readonly { value: string; label: string }[] = [
  { value: ALL_ROLES, label: "All roles" },
  { value: "research_manager", label: "Researchers" },
  { value: "teacher", label: "Teachers" },
  { value: "rater", label: "Raters" },
  { value: "admin", label: "Admins" },
  { value: "student", label: "Students" },
];

/** ``/admin/users``: every account, a page at a time, filterable by role, with a form to add one. */
export function UsersPage() {
  const { data: me } = useAuthMe();
  const [creating, setCreating] = useState(false);
  const [changingRole, setChangingRole] = useState<UserSummary | null>(null);
  const users = useUserList();
  const view = tableView(
    { isLoading: users.query.isLoading, isError: users.query.isError, rows: users.query.data?.items },
    { empty: "No users match this filter.", error: "The users did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <div className="flex shrink-0 flex-col gap-4">
          <PageHeader
            title="Users"
            lede="Every account. Change a staff member's role here; raters and students keep theirs."
            action={<Button onClick={() => setCreating((value) => !value)}>{creating ? "Cancel" : "Add user"}</Button>}
          />
          {creating ? <CreateUserForm onSuccess={() => setCreating(false)} onCancel={() => setCreating(false)} /> : null}
        </div>
      }
      toolbar={
        <>
          <RoleFilter value={users.role} onChange={users.chooseRole} />
          {users.role === "student" && me?.is_research_manager ? (
            <ExperimentFilter value={users.experimentId} onChange={users.chooseExperiment} />
          ) : null}
        </>
      }
    >
      <DataTable
        label="Users"
        columns={userColumns(me?.teacher_id ?? null, setChangingRole)}
        view={view}
        getRowId={(user) => user.id}
      />
      <DataTablePager page={users.page} pageSize={PAGE_SIZE} total={users.query.data?.total ?? 0} onPage={users.setPage} />
      <ChangeRoleDialog user={changingRole} onClose={() => setChangingRole(null)} />
    </ListPage>
  );
}

function RoleFilter({ value, onChange }: { value: string; onChange: (role: string) => void }) {
  return (
    <ToggleGroup
      aria-label="Role"
      variant="outline"
      size="sm"
      spacing={1}
      value={[value]}
      onValueChange={(next) => onChange(next[0] ?? ALL_ROLES)}
      className="flex-wrap"
    >
      {ROLE_FILTERS.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

const ANY_EXPERIMENT = "any";

/** Narrows the student list to one experiment's participants. */
function ExperimentFilter({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const { data: experiments, isLoading } = useExperiments({});
  return (
    <OptionSelect
      aria-label="In experiment"
      className="w-auto min-w-64"
      size="sm"
      disabled={isLoading}
      onValueChange={(next) => onChange(next === ANY_EXPERIMENT ? "" : next)}
      options={[
        { value: ANY_EXPERIMENT, label: "Any experiment" },
        ...(experiments ?? []).map((experiment) => ({
          value: experiment.experiment_id,
          label: `${experiment.experiment_code}${experiment.lesson_title ? ` · ${experiment.lesson_title}` : ""}`,
        })),
      ]}
      value={value || ANY_EXPERIMENT}
    />
  );
}
