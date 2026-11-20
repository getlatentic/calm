import { UsersIcon } from "lucide-react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/shared/components/ui/empty";
import { ADD_LEARNER_PATH } from "@/features/learners/lib/paths";
import { Link } from "@/shared/router";

/** A class with no learner yet: what to do first. */
export function EmptyClass() {
  return (
    <Empty className="flex-none border py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UsersIcon />
        </EmptyMedia>
        <EmptyTitle>No learners in this class yet</EmptyTitle>
        <EmptyDescription>Add the learners you teach. Each gets a student ID and a password to sign in with.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link href={ADD_LEARNER_PATH} className={buttonVariants()}>
          Add learner
        </Link>
      </EmptyContent>
    </Empty>
  );
}
