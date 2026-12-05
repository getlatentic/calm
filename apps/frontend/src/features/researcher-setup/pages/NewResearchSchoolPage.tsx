import { useMemo } from "react";

import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Card, CardContent } from "@/shared/components/ui/card";
import { useRouter } from "@/shared/router";

import { SchoolDetailsForm } from "../components/SchoolDetailsForm";
import { BackLink, NarrowPage } from "../components/SetupParts";
import { useCreateResearchSchool } from "../hooks/useSchoolSetup";

/**
 * Standalone "create a school" page — the form, on its own route, separated from the
 *  directory. On success it returns to the directory with the new school highlighted.
 */
export function NewResearchSchoolPage() {
  const router = useRouter();
  const createSchool = useCreateResearchSchool();
  const initialValues = useMemo(() => ({ name: "" }), []);
  const createAndOpenDirectory = async (values: { name: string }) => {
    const school = await createSchool.mutateAsync(values);
    router.push(`/admin/schools?created=${school.id}`);
  };

  return (
    <NarrowPage>
      <PageHeader lede="Name the school. Add classes and learners after." title="New school" />

      <Card>
        <CardContent className="space-y-4">
          <SchoolDetailsForm
            initialValues={initialValues}
            isLoading={createSchool.isPending}
            submitLabel="Create school"
            onSubmit={createAndOpenDirectory}
          />
          <BackLink href="/admin/schools">Back to schools</BackLink>
        </CardContent>
      </Card>
    </NarrowPage>
  );
}
