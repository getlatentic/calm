import { BackLink, NarrowPage, PageTitle } from "@/shared/components/ui/NarrowPage";
import { useRouter } from "@/shared/router";

import { ImportFromDocument } from "../components/ImportFromDocument";
import { makePlanPath, planPath } from "../lib/planPaths";

/** Bring a plan the teacher already has. It is written into the lesson's plan as a draft to read. */
export function ImportPlanPage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const router = useRouter();
  return (
    <NarrowPage spacing="compact">
      <BackLink href={makePlanPath(lessonPeriodId)} size="xs">
        ‹ Make the lesson plan
      </BackLink>
      <PageTitle title="Import a plan document" subtitle="Paste your plan or upload a file." />
      <ImportFromDocument
        sessionId={lessonPeriodId}
        onImported={(plan) => router.push(planPath(plan.plan_version_id))}
        cancelHref={makePlanPath(lessonPeriodId)}
      />
    </NarrowPage>
  );
}
