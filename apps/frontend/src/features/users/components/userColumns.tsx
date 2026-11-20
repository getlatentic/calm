import type { ColumnDef } from "@tanstack/react-table";

import { realEmail, signInLabel } from "../services/signIn";
import type { UserSummary } from "../types";
import { RoleCell } from "./RoleCell";

/** The users table's columns; ``currentUserId`` keeps you from changing your own role. */
export function userColumns(currentUserId: string | null): ColumnDef<UserSummary>[] {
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
    {
      id: "role",
      header: "Role",
      cell: ({ row }) => <RoleCell user={row.original} currentUserId={currentUserId} />,
    },
  ];
}
