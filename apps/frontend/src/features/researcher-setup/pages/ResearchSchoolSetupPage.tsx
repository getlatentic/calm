import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link, useSearchParams } from "@/shared/router";

import { SchoolDirectoryTable } from "../components/SchoolDirectoryTable";
import { useResearchSchools } from "../hooks/useSchoolSetup";

/** ``/admin/schools``: every school, with a just-created one (``?created=``) highlighted at the top. */
export function ResearchSchoolSetupPage() {
  const searchParams = useSearchParams();
  const createdId = searchParams.get("created");
  const schoolsQuery = useResearchSchools();
  const schools = schoolsQuery.data ?? [];

  return (
    <main className="flex w-full flex-col gap-6">
      <AdminPageHeader
        title="Schools"
        lede={`${schools.length} ${schools.length === 1 ? "school" : "schools"}: teachers' own workspaces and the study school.`}
        action={
          <Link href="/admin/schools/new" className={buttonVariants()}>
            New school
          </Link>
        }
      />
      {schoolsQuery.isLoading ? (
        <p className="text-sm text-(--ink-2)">Loading schools…</p>
      ) : schools.length === 0 ? (
        <p className="text-sm text-(--ink-2)">No schools yet.</p>
      ) : (
        <SchoolDirectoryTable schools={schools} highlightId={createdId} />
      )}
    </main>
  );
}
