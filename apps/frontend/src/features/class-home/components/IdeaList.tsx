import { ChevronRightIcon } from "lucide-react";

import { Badge } from "@/shared/components/ui/badge";
import { ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

import type { Idea } from "../lib/homeIdeas";

import { HomeRow, HomeRows, HomeSection, ROW_ICON } from "./HomeParts";
import { MakingIcon } from "./makingIcon";

type IdeaListProps = {
  ideas: Idea[];
  leave: (href: string) => void;
  /** Shown before the class exists, on /app/chat: the same rows, not yet to be opened. */
  locked?: boolean;
};

/**
 * The things the teacher can make now, each a sentence to click instead of typing. An idea is said
 * in the lesson's chat about it as her own words, and leaves Home with its exit.
 */
export function IdeaList({ ideas, leave, locked = false }: IdeaListProps) {
  if (ideas.length === 0) {
    return null;
  }
  const choose = (idea: Idea) => (event: React.MouseEvent) => {
    event.preventDefault();
    leave(idea.href);
  };
  const rowOf = (idea: Idea) =>
    locked ? <div aria-disabled="true" /> : <Link href={idea.href} onClick={choose(idea)} />;
  return (
    <HomeSection heading="From your scheme of work" name="ideas">
      <HomeRows>
        {ideas.map((idea) => (
          <HomeRow key={idea.key} data-testid="home-idea" render={rowOf(idea)}>
            <ItemMedia className={ROW_ICON} variant="icon">
              <MakingIcon making={idea.making} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{idea.title}</ItemTitle>
              <ItemDescription>{idea.detail}</ItemDescription>
            </ItemContent>
            <ItemActions>
              {idea.thisWeek && (
                <Badge className="max-sm:hidden" variant="secondary">
                  This week
                </Badge>
              )}
              <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            </ItemActions>
          </HomeRow>
        ))}
      </HomeRows>
    </HomeSection>
  );
}
