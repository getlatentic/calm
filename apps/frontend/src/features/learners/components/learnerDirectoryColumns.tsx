import type { ColumnDef } from "@tanstack/react-table";

import type { LearnerProfile } from "../types";

/** The learner directory's columns: who the learner is, the ID they sign in with, and their class. */
export const LEARNER_DIRECTORY_COLUMNS: ColumnDef<LearnerProfile>[] = [
  {
    id: "name",
    header: "Name",
    meta: { cellClassName: "font-medium text-foreground" },
    cell: ({ row }) => row.original.full_name,
  },
  {
    id: "student-id",
    header: "Student ID",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row }) => row.original.sign_in_id ?? "No sign-in",
  },
  {
    id: "class",
    header: "Class",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row }) => row.original.class_name ?? "No class",
  },
  {
    id: "year",
    header: "Year",
    meta: { cellClassName: "text-muted-foreground" },
    cell: ({ row }) => row.original.grade,
  },
];
