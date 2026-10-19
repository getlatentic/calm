import { Link } from "@/shared/router";

import { Button } from "@/shared/components/ui/Button";

import { PendingPackList } from "../components/PendingPackList";
import { usePendingPacks } from "../hooks/usePendingPacks";

/**
 * Teacher review queue: lists per-student packs awaiting approval. A pack lands
 * here automatically when its student submits the exit assessment; the teacher
 * opens one to review, optionally revise, and approve.
 */
export default function PackReviewQueuePage() {
  const { packs, isLoading, isError } = usePendingPacks();

  return (
    <main className="mx-auto w-full max-w-[60rem] p-6 md:p-8">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">
            Review
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">
            Student study packs
          </h1>
          <p className="text-(--muted)">
            Approve each personalised pack before the student can see it.
          </p>
        </div>
        <Link href="/research">
          <Button variant="ghost">Back to workspace</Button>
        </Link>
      </header>

      {isError ? (
        <div className="mb-4 rounded-2xl border border-(--danger-tint) bg-(--danger-tint) px-5 py-4 text-sm text-(--danger-ink)">
          We couldn&apos;t load the review queue. Please refresh in a moment.
        </div>
      ) : null}

      <PendingPackList packs={packs} isLoading={isLoading} />
    </main>
  );
}
