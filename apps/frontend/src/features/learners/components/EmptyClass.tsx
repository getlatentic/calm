import { UsersIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty";

/** A class with no learner yet: what to do first. */
export function EmptyClass({ onAdd }: { onAdd: () => void }) {
  return (
    <Empty className="flex-none border py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UsersIcon />
        </EmptyMedia>
        <EmptyTitle>No learners in this class yet</EmptyTitle>
        <EmptyDescription>
          Add the learners you teach. Each gets a student ID and a password to sign in with.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={onAdd}>Add learner</Button>
      </EmptyContent>
    </Empty>
  );
}
