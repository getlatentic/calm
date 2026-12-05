import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { WorkQueuePage } from "../types";

import { workItemHref } from "../services/workItems";

/** Opens the next item still to rate, when there is one. */
export function NextItemLink({ queue, label }: { label: string; queue: undefined | WorkQueuePage }) {
  if (!queue?.next_item) {
    return null;
  }
  return (
    <Link className={buttonVariants()} href={workItemHref(queue.next_item)}>
      {label}
    </Link>
  );
}
