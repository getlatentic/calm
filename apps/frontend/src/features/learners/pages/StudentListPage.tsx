import { Link } from "@/shared/router";
import { LearnerTable } from "@/features/learners/components/LearnerTable";
import { useLearnerList } from "@/features/learners/hooks/useStudentList";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";
import { buttonClass } from "@/shared/components/ui/Button";

export function LearnerListPage() {
  const { currentWorkspace } = useTeachingWorkspace();
  const { learnersQuery, learners, total, search, setSearch } = useLearnerList();

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-(--ink)">Learners</h1>
        <p className="text-xs text-(--ink-2)">
          {currentWorkspace ? `${formatClassLabel(currentWorkspace)} · ` : ""}
          {total} {total === 1 ? "learner" : "learners"}
        </p>
      </header>

      <div className="flex items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Search learners"
          placeholder="Search learners"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-64 border border-(--line-2) bg-(--surface) px-3 py-1.5 text-sm focus:border-(--accent) focus:outline-hidden"
        />
        <Link
          href="/research/teacher/learners/new"
          className={buttonClass({ variant: "secondary", size: "sm" })}
        >
          Add learner
        </Link>
      </div>

      {learnersQuery.isError ? (
        <p className="text-sm text-(--danger)">Couldn&apos;t load the learners.</p>
      ) : (
        <LearnerTable learners={learners} isLoading={learnersQuery.isLoading} />
      )}
    </div>
  );
}
