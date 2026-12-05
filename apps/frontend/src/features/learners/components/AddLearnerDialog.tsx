import { Dialog, DialogContent } from "@/shared/components/ui/dialog";

import { useAddLearnerForm } from "../hooks/useAddLearnerForm";
import { AddLearnerForm, LearnerAdded } from "./AddLearnerParts";

function AddLearner({ onDone }: { onDone: () => void }) {
  const adding = useAddLearnerForm();
  if (adding.added) {
    return (
      <LearnerAdded
        className={adding.className}
        learner={adding.added}
        onAddAnother={adding.addAnother}
        onDone={onDone}
      />
    );
  }
  return <AddLearnerForm adding={adding} onCancel={onDone} />;
}

/** Adds a learner to the open class over its learner list; their sign-in card shows once they are added. */
export function AddLearnerDialog({ open, onOpenChange }: { onOpenChange: (open: boolean) => void; open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">{open && <AddLearner onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}
