import ExperimentStoryPage from "@/features/experiments/pages/ExperimentStoryPage";
import { SiteHeader } from "@/shared/components/site/SiteHeader";
import { Link } from "@/shared/router";

/** ``/study/stories/:experimentId``: one lesson's story, read-only, open to anyone. */
export default function StudyStoryPage({
  experimentId,
}: {
  experimentId: string;
}) {
  return (
    <div className="min-h-screen bg-(--bg)">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1200px] px-4 pt-6 sm:px-6">
        <Link
          href="/study#stories"
          className="text-sm text-(--accent-deep) no-underline hover:underline"
        >
          ← The study
        </Link>
        <ExperimentStoryPage experimentId={experimentId} />
      </main>
    </div>
  );
}
