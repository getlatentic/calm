import type { ReactNode } from "react";

import ExperimentStoryPage from "@/features/experiments/pages/ExperimentStoryPage";
import { SiteHeader } from "@/shared/components/site/SiteHeader";
import { Link } from "@/shared/router";

import { PageBackground } from "../components/StudyParts";

function StoryMain({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-[1200px] px-4 pt-6 sm:px-6">{children}</main>;
}

function BackLink() {
  return (
    <Link className="text-sm text-primary no-underline hover:underline" href="/study#stories">
      ← The study
    </Link>
  );
}

/** ``/study/stories/:experimentId``: one lesson's story, read-only, open to anyone. */
export default function StudyStoryPage({
  experimentId,
}: {
  experimentId: string;
}) {
  return (
    <PageBackground>
      <SiteHeader />
      <StoryMain>
        <BackLink />
        <ExperimentStoryPage experimentId={experimentId} />
      </StoryMain>
    </PageBackground>
  );
}
