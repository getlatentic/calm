import type { FormEvent } from "react";

import { ArrowUpIcon, ChevronDownIcon } from "lucide-react";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { AskFrame } from "@/features/class-home/components/HomeParts";
import { Button } from "@/shared/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/shared/components/ui/input-group";

const FIELD = {
  "aria-label": "What do you want to make?",
  placeholder: "Ask for a lesson plan, slides or a class test",
  className: "min-h-14 text-base md:text-base",
  "data-testid": "teach-ask",
};

const SEND = {
  type: "submit",
  size: "icon-sm",
  className: "ml-auto rounded-lg",
  "aria-label": "Make it",
  "data-testid": "teach-ask-send",
  // Not ``disabled``: a disabled control fades the whole input group, and Home's box never fades.
  "aria-disabled": true,
  variant: "secondary",
} as const;

const holdUntilOpen = (event: FormEvent) => event.preventDefault();

/** The week the box is about, as Home's week picker shows it; it opens once the class exists. */
function WeekChip({ week }: { week: WeekRow }) {
  return (
    <Button
      aria-disabled
      className="cursor-default bg-accent text-accent-foreground hover:bg-accent"
      data-testid="teach-week"
      size="xs"
      variant="secondary"
    >
      Week {week.number} · {week.title}
      <ChevronDownIcon />
    </Button>
  );
}

/**
 * Home's ask box before the visitor's class exists: they can start typing, and the class's Home
 * keeps their words; sending waits for that Home.
 */
export function GuestAskBox({
  onType,
  text,
  week,
}: {
  onType: (text: string) => void;
  text: string;
  week: null | WeekRow;
}) {
  return (
    <AskFrame>
      <form data-home="ask" onSubmit={holdUntilOpen}>
        <InputGroup className="rounded-xl border-primary/25 bg-card shadow-none">
          <InputGroupTextarea {...FIELD} value={text} onChange={(event) => onType(event.target.value)} />
          <InputGroupAddon align="block-end">
            {week && <WeekChip week={week} />}
            <InputGroupButton {...SEND}>
              <ArrowUpIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </AskFrame>
  );
}
