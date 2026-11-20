import type { ColumnDef } from "@tanstack/react-table";

import { realEmail, signInLabel } from "../services/signIn";
import type { UserSummary } from "../types";
import { roleLabel } from "../services/roleLabel";
import { UserActions } from "./UserActions";

/** The users table's columns; ``currentUserId`` keeps you from changing your own role, ``onChangeRole`` opens the dialog. */
export function userColumns(
  currentUserId: string | null,
  onChangeRole: (user: UserSummary) => void,
): ColumnDef<UserSummary>[] {
  return [
    {
      id: "name",
      header: "Name",
      meta: { cellClassName: "font-medium text-foreground" },
      cell: ({ row }) => row.original.full_name ?? "—",
    },
    {
      id: "email",
      header: "Email",
      meta: { cellClassName: "text-muted-foreground" },
      cell: ({ row }) => realEmail(row.original.email) ?? "—",
    },
    {
      id: "sign-in",
      header: "Sign-in",
      meta: { cellClassName: "whitespace-nowrap text-muted-foreground" },
      cell: ({ row }) => signInLabel(row.original.auth_id),
    },
    { id: "role", header: "Role", meta: { cellClassName: "text-muted-foreground" }, cell: ({ row }) => roleLabel(row.original.role) },
    {
      id: "actions",
      meta: { className: "w-12 text-right" },
      cell: ({ row }) => <UserActions user={row.original} currentUserId={currentUserId} onChangeRole={onChangeRole} />,
    },
  ];
}
