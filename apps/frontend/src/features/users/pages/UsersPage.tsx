import { useState } from "react";

import { useExperiments } from "@/features/experiments/hooks/useExperiments";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { ChangeRoleDialog } from "../components/ChangeRoleDialog";
import { NewAccessCodeDialog } from "../components/NewAccessCodeDialog";
import { userColumns } from "../components/userColumns";
import { PageTop } from "../components/UserFormParts";
import { useUserDialogs } from "../hooks/useUserDialogs";
import { ALL_ROLES, useUserList } from "../hooks/useUsers";
import {
  experimentFilterValue,
  experimentFromOption,
  experimentOptions,
  showExperimentFilter,
} from "../services/userView";
import { CreateUserForm } from "./CreateUserForm";

const ROLE_FILTERS: readonly { label: string; value: string }[] = [
  { value: ALL_ROLES, label: "All roles" },
  { value: "research_manager", label: "Researchers" },
  { value: "teacher", label: "Teachers" },
  { value: "rater", label: "Raters" },
  { value: "admin", label: "Admins" },
  { value: "student", label: "Students" },
];

const ROLE_TOGGLE = {
  "aria-label": "Role",
  variant: "outline",
  size: "sm",
  spacing: 1,
  className: "flex-wrap",
} as const;

function RoleFilter({ value, onChange }: { onChange: (role: string) => void; value: string }) {
  const choose = (next: string[]) => onChange(next[0] ?? ALL_ROLES);
  return (
    <ToggleGroup {...ROLE_TOGGLE} value={[value]} onValueChange={choose}>
      {ROLE_FILTERS.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

const EXPERIMENT_SELECT = {
  "aria-label": "In experiment",
  className: "w-auto min-w-64",
  size: "sm",
} as const;

/** Narrows the student list to one experiment's participants. */
function ExperimentFilter({ value, onChange }: { onChange: (next: string) => void; value: string }) {
  const { data: experiments, isLoading } = useExperiments({});
  const options = experimentOptions(experiments ?? []);
  const choose = (next: string) => onChange(experimentFromOption(next));
  return (
    <OptionSelect
      {...EXPERIMENT_SELECT}
      disabled={isLoading}
      options={options}
      value={experimentFilterValue(value)}
      onValueChange={choose}
    />
  );
}

/** ``/admin/users``: every account, a page at a time, filterable by role, with a form to add one. */
export function UsersPage() {
  const { data: me } = useAuthMe();
  const [creating, setCreating] = useState(false);
  const dialogs = useUserDialogs();
  const users = useUserList();
  const teacherId = me?.teacher_id ?? null;
  const total = users.query.data?.total ?? 0;
  const addLabel = creating ? "Cancel" : "Add user";
  const toggleCreating = () => setCreating((value) => !value);
  const closeForm = () => setCreating(false);
  const filtersExperiments = showExperimentFilter(users.role, Boolean(me?.is_research_manager));
  const view = tableView(
    { isLoading: users.query.isLoading, isError: users.query.isError, rows: users.query.data?.items },
    { empty: "No users match this filter.", error: "The users did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <PageTop>
          <PageHeader
            action={<Button onClick={toggleCreating}>{addLabel}</Button>}
            lede="Every account. Change a staff member's role here; raters and students keep theirs."
            title="Users"
          />
          {creating && <CreateUserForm onCancel={closeForm} onSuccess={closeForm} />}
        </PageTop>
      }
      toolbar={
        <>
          <RoleFilter value={users.role} onChange={users.chooseRole} />
          {filtersExperiments && <ExperimentFilter value={users.experimentId} onChange={users.chooseExperiment} />}
        </>
      }
    >
      <DataTable
        columns={userColumns(teacherId, dialogs.actions)}
        getRowId={(user) => user.id}
        label="Users"
        view={view}
      />
      <DataTablePager page={users.page} pageSize={PAGE_SIZE} total={total} onPage={users.setPage} />
      <ChangeRoleDialog user={dialogs.changingRole} onClose={dialogs.close} />
      <NewAccessCodeDialog user={dialogs.makingAccessCode} onClose={dialogs.close} />
    </ListPage>
  );
}
