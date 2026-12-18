import { ChevronRightIcon } from "lucide-react";

import { ItemContent, ItemDescription, ItemTitle } from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

import type { RecentChatRow } from "../lib/recentChatRows";

import { HomeRow, HomeRows, HomeSection } from "./HomeParts";

/** The chats the teacher has had lately, to carry on in, once there are any. */
export function RecentChatList({ rows }: { rows: RecentChatRow[] }) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <HomeSection heading="Recent chats" name="chats">
      <HomeRows>
        {rows.map((row) => (
          <HomeRow key={row.key} data-testid="recent-chat" render={<Link href={row.href} />}>
            <ItemContent>
              <ItemTitle>{row.title}</ItemTitle>
              <ItemDescription>{row.detail}</ItemDescription>
            </ItemContent>
            <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
          </HomeRow>
        ))}
      </HomeRows>
    </HomeSection>
  );
}
