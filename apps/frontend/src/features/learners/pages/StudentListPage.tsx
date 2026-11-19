import { Link } from "@/shared/router";
import {
  ORDER_LABEL,
  type LearnerOrder,
} from "@/features/learners/lib/arrangeLearners";
import { LearnersPanel } from "@/features/learners/components/LearnersPanel";
import { LearnerTable } from "@/features/learners/components/LearnerTable";
import { useLearnerList } from "@/features/learners/hooks/useStudentList";
import { SIGN_IN_CARDS_PATH } from "@/features/learners/pages/NewStudentPage";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";
import { buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

export function LearnerListPage() {
  const { currentWorkspace } = useTeachingWorkspace();
  const {
    learnersQuery,
    learners,
    total,
    notesToReview,
    search,
    setSearch,
    order,
    setOrder,
  } = useLearnerList();

  return (
    <WorkspacePage
      panel={<LearnersPanel notesToReview={notesToReview} whose="" />}
    >
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-(--ink)">Learners</h1>
          <p className="text-xs text-(--ink-2)">
            {currentWorkspace ? `${formatClassLabel(currentWorkspace)} · ` : ""}
            {total} {total === 1 ? "learner" : "learners"}
            {notesToReview > 0
              ? ` · ${notesToReview} ${notesToReview === 1 ? "note" : "notes"} to review`
              : ""}
          </p>
        </header>

        <div className="flex items-center justify-between gap-3">
          <Input
            type="search"
            aria-label="Search learners"
            placeholder="Search learners"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-64"
          />
          <div className="flex items-center gap-3">
            <OptionSelect
              aria-label="Sort"
              options={(Object.keys(ORDER_LABEL) as LearnerOrder[]).map((key) => ({
                value: key,
                label: `Sort: ${ORDER_LABEL[key].toLowerCase()}`,
              }))}
              value={order}
              onValueChange={(value) => setOrder(value as LearnerOrder)}
              className="w-auto"
            />
            <Link
              href={SIGN_IN_CARDS_PATH}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign-in cards
            </Link>
            <Link
              href="/research/teacher/learners/new"
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Add learner
            </Link>
          </div>
        </div>

        {learnersQuery.isError ? (
          <p className="text-sm text-(--danger)">
            Couldn&apos;t load the learners.
          </p>
        ) : (
          <LearnerTable
            learners={learners}
            isLoading={learnersQuery.isLoading}
          />
        )}
      </div>
    </WorkspacePage>
  );
}
