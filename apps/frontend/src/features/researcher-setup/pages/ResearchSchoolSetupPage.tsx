import { useState } from "react";

import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { buttonVariants } from "@/shared/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { Link, useSearchParams } from "@/shared/router";

import { SCHOOL_COLUMNS } from "../components/schoolColumns";
import { useResearchSchools } from "../hooks/useSchoolSetup";
import type { SchoolKind } from "../types";

const ALL = "all";
const KINDS = [
  { value: ALL, label: "All" },
  { value: "school", label: "Schools" },
  { value: "personal", label: "Personal workspaces" },
] as const;

/** ``/admin/schools``: every school, newest first, so one just created (``?created=``) leads the first page. */
export function ResearchSchoolSetupPage() {
  const createdId = useSearchParams().get("created");
  const [kind, setKind] = useState<SchoolKind | null>(null);
  const { query, page, setPage } = useResearchSchools(kind);
  const total = query.data?.total ?? 0;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "None of this type yet.", error: "The schools did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <PageHeader
          title="Schools"
          lede="Real schools, and the personal workspace each teacher gets when they sign up."
          action={
            <Link href="/admin/schools/new" className={buttonVariants()}>
              New school
            </Link>
          }
        />
      }
      toolbar={
        <ToggleGroup
          aria-label="Type"
          variant="outline"
          size="sm"
          spacing={1}
          value={[kind ?? ALL]}
          onValueChange={(next) => setKind(next[0] === ALL || !next[0] ? null : (next[0] as SchoolKind))}
        >
          {KINDS.map((option) => (
            <ToggleGroupItem key={option.value} value={option.value}>
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <DataTable
        label="Schools"
        columns={SCHOOL_COLUMNS}
        view={view}
        getRowId={(school) => school.id}
        highlightRowId={createdId}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </ListPage>
  );
}
