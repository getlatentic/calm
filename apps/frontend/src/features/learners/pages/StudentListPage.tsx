import { LearnersPanel } from "@/features/learners/components/LearnersPanel";
import { AddLearnerDialog } from "@/features/learners/components/AddLearnerDialog";
import { ClassListBody, ClassListToolbar, ListActions } from "@/features/learners/components/LearnerListParts";
import { useLearnerListPage } from "@/features/learners/hooks/useLearnerListPage";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

/** ``/app/learners``: the open class, a page at a time, those needing the most help first. */
export function LearnerListPage() {
  const page = useLearnerListPage();
  return (
    <WorkspacePage panel={<LearnersPanel notesToReview={page.notesToReview} whose="" />}>
      <ListPage
        as="div"
        header={<PageHeader title="Learners" lede={page.lede} action={page.hasLearners && <ListActions onAdd={page.startAdding} />} />}
        toolbar={page.showToolbar && <ClassListToolbar page={page} />}
      >
        <ClassListBody page={page} />
      </ListPage>
      <AddLearnerDialog open={page.adding} onOpenChange={page.setAdding} />
    </WorkspacePage>
  );
}
