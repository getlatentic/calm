import { useState } from "react";

import { useExperiments } from "@/features/experiments/hooks/useExperiments";
import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { AdminPageHeader } from "@/features/admin/AdminPageHeader";

import { RoleCell } from "../components/RoleCell";
import { useUsers } from "../hooks/useUsers";
import { ONBOARDABLE_ROLES, OnboardableRole, UserSummary } from "../types";
import { CreateUserForm } from "./CreateUserForm";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

// A toggle cannot carry an empty value, so "every role" has this one.
const ALL_ROLES = "all";

const ROLE_FILTERS: readonly { value: string; label: string }[] = [
  { value: ALL_ROLES, label: "All roles" },
  { value: "research_manager", label: "Researchers" },
  { value: "teacher", label: "Teachers" },
  { value: "rater", label: "Raters" },
  { value: "admin", label: "Admins" },
  { value: "student", label: "Students" },
] as const;

/** Admin-only: every user across every role, filterable, with a quick onboard form. */
export function UsersPage() {
  const [roleFilter, setRoleFilter] = useState<string>(ALL_ROLES);
  const [experimentFilter, setExperimentFilter] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const { data: users, isLoading, isError } = useUsers(
    roleFilter === ALL_ROLES ? null : roleFilter,
    experimentFilter || null
  );

  return (
    <main className="flex w-full flex-col gap-6">
      <AdminPageHeader
        title="Users"
        lede="Every account. Change a staff member's role here; raters and students keep theirs."
        action={
          <Button onClick={() => setCreating((value) => !value)}>{creating ? "Cancel" : "Add user"}</Button>
        }
      />

      {creating ? (
        <CreateUserForm
          onSuccess={() => setCreating(false)}
          onCancel={() => setCreating(false)}
        />
      ) : null}

      <ToggleGroup
        aria-label="Role"
        size="sm"
        spacing={1}
        value={[roleFilter]}
        onValueChange={(next) => {
          const role = next[0] ?? ALL_ROLES;
          setRoleFilter(role);
          // Experiment scoping only applies to students; clear when leaving.
          if (role !== "student") setExperimentFilter("");
        }}
        className="flex-wrap"
      >
        {ROLE_FILTERS.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value}>
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {roleFilter === "student" ? (
        <ExperimentFilter
          value={experimentFilter}
          onChange={setExperimentFilter}
        />
      ) : null}

      {isLoading ? (
        <p className="text-sm text-(--muted)">Loading users…</p>
      ) : isError ? (
        <p className="text-sm text-(--danger)">Couldn&apos;t load users.</p>
      ) : !users?.length ? (
        <p className="text-sm text-(--muted)">No users match this filter.</p>
      ) : (
        <UserTable users={users} />
      )}
    </main>
  );
}

const ANY_EXPERIMENT = "any";

/** Narrows the student list to one experiment's participants. */
function ExperimentFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const { data: experiments, isLoading } = useExperiments({});
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-(--muted)">In experiment:</span>
      <OptionSelect
        aria-label="In experiment"
        className="w-auto min-w-64"
        disabled={isLoading}
        onValueChange={(next) => onChange(next === ANY_EXPERIMENT ? "" : next)}
        options={[
          { value: ANY_EXPERIMENT, label: "Any experiment" },
          ...(experiments ?? []).map((experiment) => ({
            value: experiment.experiment_id,
            label: `${experiment.experiment_code}${
              experiment.lesson_title ? ` · ${experiment.lesson_title}` : ""
            }`,
          })),
        ]}
        value={value || ANY_EXPERIMENT}
      />
    </div>
  );
}

function UserTable({ users }: { users: UserSummary[] }) {
  const { data: me } = useAuthMe();
  const currentUserId = me?.teacher_id ?? null;
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Sign-in</TableHead>
            <TableHead>Role</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <UserRow key={user.id} user={user} currentUserId={currentUserId} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** One user row. The role-linked id (EVR / STU) appears as muted subtext under
 *  the role badge — a reference handle, not a link. */
function UserRow({ user, currentUserId }: { user: UserSummary; currentUserId: string | null }) {
  const profileId = user.rater_id ?? user.student_id ?? null;
  return (
    <TableRow>
      <TableHead scope="row" className="align-top font-medium whitespace-normal text-(--ink)">
        {user.full_name ?? "—"}
      </TableHead>
      <TableCell className="text-(--ink-2)">{user.email ?? "—"}</TableCell>
      <TableCell className="text-(--ink-2)">{signInLabel(user.auth_id)}</TableCell>
      <TableCell>
        <RoleCell user={user} currentUserId={currentUserId} />
        {profileId ? (
          <div className="mt-1 text-xs text-(--muted)">
            {profileId}
          </div>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

/** How the user signs in: Google, or the access code an older account still has. */
function signInLabel(authId: string): string {
  const [provider, value] = authId.split("|", 2);
  if (provider === "google") return "Google";
  return provider === "code" && value ? `code: ${value}` : authId;
}

// Re-export the onboardable roles enum constant so the form's import is local.
export { ONBOARDABLE_ROLES };
export type { OnboardableRole };
