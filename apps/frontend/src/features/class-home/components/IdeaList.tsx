import { Badge } from "@/shared/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

import type { Idea } from "../lib/homeIdeas";
import { MakingIcon } from "./makingIcon";

/** The things the teacher can make now, each a sentence to click instead of typing. */
export function IdeaList({ ideas }: { ideas: Idea[] }) {
  if (ideas.length === 0) return null;
  return (
    <ItemGroup aria-label="Ideas" className="gap-1">
      {ideas.map((idea) => (
        <Item key={idea.key} size="sm" render={<Link href={idea.href} />} data-testid="home-idea">
          <ItemMedia variant="icon">
            <MakingIcon making={idea.making} />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{idea.title}</ItemTitle>
            <ItemDescription>{idea.detail}</ItemDescription>
          </ItemContent>
          {idea.thisWeek ? (
            <ItemActions className="max-sm:hidden">
              <Badge variant="secondary">This week</Badge>
            </ItemActions>
          ) : null}
        </Item>
      ))}
    </ItemGroup>
  );
}
