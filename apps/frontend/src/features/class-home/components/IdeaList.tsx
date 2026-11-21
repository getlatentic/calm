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

import { rememberAsk } from "@/features/agent-chat/lib/chatRequest";

import type { Idea } from "../lib/homeIdeas";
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
    <section
      data-home="ideas"
      aria-labelledby="ideas-heading"
      className="flex flex-col gap-2"
    >
      <h2
        id="ideas-heading"
        className="text-sm font-medium text-muted-foreground"
      >
        From your scheme of work
      </h2>
      <ItemGroup className="gap-1">
        {ideas.map((idea) => (
          <Item
            key={idea.key}
            size="sm"
            render={<Link href={idea.href} onClick={choose(idea)} />}
            data-testid="home-idea"
          >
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
    </section>
  );
}
