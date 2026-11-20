import { useState } from "react";

import { useExperiments } from "@/features/experiments/hooks/useExperiments";
import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { PAGE_SIZE } from "@/shared/api/page";
import { TablePager } from "@/shared/components/ui/table-pager";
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
  const { data: me } = useAuthMe();
  const [roleFilter, setRoleFilter] = useState<string>(ALL_ROLES);
  const [experimentFilter, setExperimentFilter] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useUsers(
    roleFilter === ALL_ROLES ? null : roleFilter,
    experimentFilter || null,
    page,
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
        variant="outline"
        size="sm"
        spacing={1}
        value={[roleFilter]}
        onValueChange={(next) => {
          const role = next[0] ?? ALL_ROLES;
          setRoleFilter(role);
          setPage(1);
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

      {roleFilter === "student" && me?.is_research_manager ? (
        <ExperimentFilter
          value={experimentFilter}
          onChange={(next) => {
            setExperimentFilter(next);
            setPage(1);
          }}
        />
      ) : null}

      {isLoading ? (
        <p className="text-sm text-(--muted)">Loading users…</p>
      ) : isError ? (
        <p className="text-sm text-(--danger)">Couldn&apos;t load users.</p>
      ) : !data?.items.length ? (
        <p className="text-sm text-(--muted)">No users match this filter.</p>
      ) : (
        <>
          <UserTable users={data.items} />
          <TablePager page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />
        </>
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

/** One user: name, email, how they sign in, and their role. */
function UserRow({ user, currentUserId }: { user: UserSummary; currentUserId: string | null }) {
  return (
    <TableRow className="h-13">
      <TableHead scope="row" className="align-middle font-medium text-(--ink)">
        {user.full_name ?? "—"}
      </TableHead>
      <TableCell className="align-middle text-(--ink-2)">{realEmail(user.email) ?? "—"}</TableCell>
      <TableCell className="align-middle whitespace-nowrap text-(--ink-2)">{signInLabel(user.auth_id)}</TableCell>
      <TableCell className="align-middle">
        <RoleCell user={user} currentUserId={currentUserId} />
      </TableCell>
    </TableRow>
  );
}

/** A learner's account carries a placeholder address on the reserved ``.invalid`` domain, not a real one. */
function realEmail(email: string | null | undefined): string | null {
  return email && !email.endsWith(".invalid") ? email : null;
}

/** How the user signs in: Google, the student ID on a learner's card, or an older access code. */
export function signInLabel(authId: string): string {
  const [provider, value] = authId.split("|", 2);
  if (provider === "google") return "Google";
  if (provider === "learner" && value) return `Student ID ${value}`;
  return provider === "code" && value ? `Access code: ${value}` : authId;
}

// Re-export the onboardable roles enum constant so the form's import is local.
export { ONBOARDABLE_ROLES };
export type { OnboardableRole };
