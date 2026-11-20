import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { workItemHref } from "../services/workItems";
import type { WorkQueuePage } from "../types";

/** Opens the next item still to rate, when there is one. */
export function NextItemLink({ queue, label }: { queue: WorkQueuePage | undefined; label: string }) {
  if (!queue?.next_item) return null;
  return (
    <Link className={buttonVariants()} href={workItemHref(queue.next_item)}>
      {label}
    </Link>
  );
}
