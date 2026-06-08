import { Suspense } from "react";

import { ResearchSchoolSetupPage } from "@/features/researcher-setup/pages/ResearchSchoolSetupPage";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ResearchSchoolSetupPage />
    </Suspense>
  );
}
