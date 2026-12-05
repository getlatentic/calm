import { rememberAsk } from "@/features/agent-chat/lib/chatRequest";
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

import { HomeSection } from "./HomeParts";
import { MakingIcon } from "./makingIcon";

/**
 * The things the teacher can make now, each a sentence to click instead of typing. An idea is said
 * in the lesson's chat about it as her own words, and leaves Home with its exit.
 */
export function IdeaList({
  ideas,
  leave,
}: {
  ideas: Idea[];
  leave: (href: string) => void;
}) {
  if (ideas.length === 0) return null;
  const choose = (idea: Idea) => (event: React.MouseEvent) => {
    event.preventDefault();
    rememberAsk(
      idea.lessonId,
      idea.said,
      idea.making === "plan" ? undefined : idea.making,
    );
    leave(idea.href);
  };
  return (
    <HomeSection heading="From your scheme of work" name="ideas">
      <ItemGroup className="gap-1">
        {ideas.map((idea) => (
          <Item
            key={idea.key}
            data-testid="home-idea"
            render={<Link href={idea.href} onClick={choose(idea)} />}
            size="sm"
          >
            <ItemMedia variant="icon">
              <MakingIcon making={idea.making} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{idea.title}</ItemTitle>
              <ItemDescription>{idea.detail}</ItemDescription>
            </ItemContent>
            {idea.thisWeek && (
              <ItemActions className="max-sm:hidden">
                <Badge variant="secondary">This week</Badge>
              </ItemActions>
            )}
          </Item>
        ))}
      </ItemGroup>
    </HomeSection>
  );
}
