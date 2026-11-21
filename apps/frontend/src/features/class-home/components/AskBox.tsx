import { ArrowUpIcon } from "lucide-react";
import { useId } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/shared/components/ui/input-group";

import type { WeekRow } from "@/features/class-landing/lib/weeks";
import { useAsk } from "../hooks/useAsk";
import type { MaterialType } from "../lib/homeIdeas";

type AskBoxProps = {
  weeks: WeekRow[];
  teachingWeek: WeekRow | null;
  materials: MaterialType[];
  leave: (href: string) => void;
};

const SAY = {
  empty: "Say what you want to make, such as “slides for this week”.",
  none: "Nothing in the scheme of work matches that. Try a topic or a week, such as “fractions” or “week 4”.",
} as const;

/** One box to say what to make: it opens that lesson, or asks which lesson was meant. */
export function AskBox(props: AskBoxProps) {
  const { text, type, send, outcome, open } = useAsk(props);
  const hintId = useId();
  const thisWeek = props.teachingWeek;
  return (
    <div className="flex flex-col gap-2">
      <form
        data-home="ask"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <InputGroup className="rounded-2xl bg-card shadow-xs">
          <InputGroupTextarea
            aria-label="What do you want to make?"
            aria-describedby={outcome.kind === "empty" || outcome.kind === "none" ? hintId : undefined}
            aria-invalid={outcome.kind === "empty" || outcome.kind === "none" || undefined}
            placeholder="Ask for a lesson plan, slides or a class test"
            value={text}
            onChange={(event) => type(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            className="min-h-14 text-base md:text-base"
            data-testid="home-ask"
          />
          <InputGroupAddon align="block-end">
            {thisWeek ? (
              <Badge variant="secondary">
                Week {thisWeek.number} · {thisWeek.title}
              </Badge>
            ) : null}
            <InputGroupButton
              type="submit"
              variant={text.trim() ? "default" : "secondary"}
              size="icon-sm"
              className="ml-auto rounded-lg"
              aria-label="Make it"
              data-testid="home-ask-send"
            >
              <ArrowUpIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
      {outcome.kind === "empty" || outcome.kind === "none" ? (
        <p id={hintId} role="alert" className="px-1 text-sm text-destructive">
          {SAY[outcome.kind]}
        </p>
      ) : null}
      {outcome.kind === "choose" ? (
        <div role="group" aria-label="Which lesson?" className="flex flex-col gap-2 px-1">
          <p className="text-sm text-muted-foreground">Which lesson?</p>
          <div className="flex flex-wrap gap-2">
            {outcome.lessons.map((lesson) => (
              <Button key={lesson.id} variant="outline" size="sm" onClick={() => open(lesson, outcome.making)}>
                Week {lesson.weekNumber} · {lesson.title}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
