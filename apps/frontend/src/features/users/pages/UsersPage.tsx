import { useState } from "react";

import { useExperiments } from "@/features/experiments/hooks/useExperiments";
import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { cn } from "@/shared/lib/utils";

import { RoleCell } from "../components/RoleCell";
import { useUsers } from "../hooks/useUsers";
import { ONBOARDABLE_ROLES, OnboardableRole, UserSummary } from "../types";
import { CreateUserForm } from "./CreateUserForm";

const ROLE_FILTERS: readonly { value: string; label: string }[] = [
  { value: "", label: "All roles" },
  { value: "research_manager", label: "Researchers" },
  { value: "teacher", label: "Teachers" },
  { value: "rater", label: "Raters" },
  { value: "admin", label: "Admins" },
  { value: "student", label: "Students" },
] as const;

/** Admin-only: every user across every role, filterable, with a quick onboard form. */
export function UsersPage() {
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [experimentFilter, setExperimentFilter] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const { data: users, isLoading, isError } = useUsers(
    roleFilter || null,
    experimentFilter || null
  );

  return (
    <main className="flex w-full flex-col gap-6 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent)">
            Admin · Users
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">Manage users</h1>
          <p className="text-sm text-(--muted)">
            Every researcher, teacher, rater, student and admin. Change a staff member&apos;s
            role here; raters and students keep theirs.
          </p>
        </div>
        <Button onClick={() => setCreating((value) => !value)} className="font-semibold">
          {creating ? "Cancel" : "Add user"}
        </Button>
      </header>

      {creating ? (
        <CreateUserForm
          onSuccess={() => setCreating(false)}
          onCancel={() => setCreating(false)}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-(--muted)">Role:</span>
        {ROLE_FILTERS.map((option) => (
          <Button
            key={option.value}
            size="sm"
            variant="outline"
            onClick={() => {
              setRoleFilter(option.value);
              // Experiment scoping only applies to students; clear when leaving.
              if (option.value !== "student") setExperimentFilter("");
            }}
            className={cn(
              "rounded-none text-sm font-normal",
              roleFilter === option.value
                ? "border-(--accent) bg-(--accent-soft) font-semibold text-(--accent) hover:bg-(--accent-soft)"
                : "text-(--ink-2) hover:border-(--accent)"
            )}
          >
            {option.label}
          </Button>
        ))}
      </div>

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
    <div className="overflow-x-auto border border-(--line) bg-(--surface)">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-(--line) text-[11px] font-semibold uppercase tracking-[0.08em] text-(--muted)">
          <tr>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Sign-in</th>
            <th className="px-4 py-3">Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <UserRow key={user.id} user={user} currentUserId={currentUserId} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One user row. The role-linked id (EVR / STU) appears as muted subtext under
 *  the role badge — a reference handle, not a link. */
function UserRow({ user, currentUserId }: { user: UserSummary; currentUserId: string | null }) {
  const profileId = user.rater_id ?? user.student_id ?? null;
  return (
    <tr className="border-b border-(--line) last:border-b-0 align-top">
      <td className="px-4 py-3 font-medium text-(--ink)">
        {user.full_name ?? "—"}
      </td>
      <td className="px-4 py-3 font-mono text-xs text-(--muted)">
        {user.email ?? "—"}
      </td>
      <td className="px-4 py-3 font-mono text-xs text-(--ink-2)">
        {signInLabel(user.auth_id)}
      </td>
      <td className="px-4 py-3">
        <RoleCell user={user} currentUserId={currentUserId} />
        {profileId ? (
          <div className="mt-1 font-mono text-[11px] text-(--muted)">
            {profileId}
          </div>
        ) : null}
      </td>
    </tr>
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
