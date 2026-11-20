import { Link } from "@/shared/router";
import { useRouter } from "@/shared/router";
import { useMemo } from "react";

import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { Card } from "@/shared/components/ui/card";

import { SchoolDetailsForm } from "../components/SchoolDetailsForm";
import { useCreateResearchSchool } from "../hooks/useSchoolSetup";

/** Standalone "create a school" page — the form, on its own route, separated from the
 *  directory. On success it returns to the directory with the new school highlighted. */
export function NewResearchSchoolPage() {
  const router = useRouter();
  const createSchool = useCreateResearchSchool();
  const initialValues = useMemo(() => ({ name: "", school_code: "" }), []);

  return (
    <main className="flex w-full max-w-xl flex-col gap-6">
      <AdminPageHeader title="New school" lede="Name the school and give it a short code. Add classes and learners after." />

      <Card size="lg" className="space-y-4">
        <SchoolDetailsForm
          initialValues={initialValues}
          isLoading={createSchool.isPending}
          submitLabel="Create school"
          onSubmit={async (values) => {
            const school = await createSchool.mutateAsync(values);
            router.push(`/admin/schools?created=${school.id}`);
          }}
        />
        <Link
          className="inline-flex text-sm font-semibold text-(--accent-deep) hover:underline"
          href="/admin/schools"
        >
          Back to schools
        </Link>
      </Card>
    </main>
  );
}
