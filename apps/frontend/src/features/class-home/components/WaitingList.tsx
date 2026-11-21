import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/shared/components/ui/item";
import { ChevronRightIcon } from "lucide-react";
import { Link } from "@/shared/router";

import type { WaitingItem } from "../lib/waitingItems";

/** What waits for the teacher to review, once there is any. */
export function WaitingList({ items }: { items: WaitingItem[] }) {
  if (items.length === 0) return null;
  return (
    <section data-home="waiting" aria-labelledby="waiting-heading" className="flex flex-col gap-2">
      <h2 id="waiting-heading" className="text-sm font-medium text-muted-foreground">
        Needs your review
      </h2>
      <ItemGroup className="gap-2">
        {items.map((item) => (
          <Item key={item.key} variant="outline" size="sm" render={<Link href={item.href} />}>
            <ItemContent>
              <ItemTitle>{item.title}</ItemTitle>
              <ItemDescription>{item.detail}</ItemDescription>
            </ItemContent>
            <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
          </Item>
        ))}
      </ItemGroup>
    </section>
  );
}
