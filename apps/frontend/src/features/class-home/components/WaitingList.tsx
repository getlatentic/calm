import { ChevronRightIcon } from "lucide-react";

import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

import type { WaitingItem } from "../lib/waitingItems";

import { HomeSection } from "./HomeParts";

/** What waits for the teacher to review, once there is any. */
export function WaitingList({ items }: { items: WaitingItem[] }) {
  if (items.length === 0) return null;
  return (
    <HomeSection heading="Needs your review" name="waiting">
      <ItemGroup className="gap-2">
        {items.map((item) => (
          <Item key={item.key} render={<Link href={item.href} />} size="sm" variant="outline">
            <ItemContent>
              <ItemTitle>{item.title}</ItemTitle>
              <ItemDescription>{item.detail}</ItemDescription>
            </ItemContent>
            <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
          </Item>
        ))}
      </ItemGroup>
    </HomeSection>
  );
}
