import { ArrowUpIcon } from "lucide-react";
import { useId } from "react";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { Button } from "@/shared/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/shared/components/ui/input-group";

import type { LessonMatch, Making } from "../lib/askIntent";
import type { MaterialType } from "../lib/homeIdeas";

import { useAsk } from "../hooks/useAsk";
import { type AskOutcome, askView } from "../lib/askView";
import { AskLayout, AskProblem, LessonChoice } from "./HomeParts";
import { WeekPicker } from "./WeekPicker";

type AskBoxProps = {
  leave: (href: string) => void;
  materials: MaterialType[];
  /** The week an ask that names none is about. */
  shownWeek: null | WeekRow;
  teachingWeek: null | WeekRow;
  weeks: WeekRow[];
};

const FIELD = {
  "aria-label": "What do you want to make?",
  placeholder: "Ask for a lesson plan, slides or a class test",
  className: "min-h-14 text-base md:text-base",
  "data-testid": "home-ask",
};

const SEND = {
  type: "submit",
  size: "icon-sm",
  className: "ml-auto rounded-lg",
  "aria-label": "Make it",
  "data-testid": "home-ask-send",
} as const;

function LessonChoices({
  choice,
  onOpen,
}: {
  choice: Extract<AskOutcome, { kind: "choose" }>;
  onOpen: (lesson: LessonMatch, making: Making) => void;
}) {
  return (
    <LessonChoice>
      {choice.lessons.map((lesson) => (
        <Button key={lesson.id} size="sm" variant="outline" onClick={() => onOpen(lesson, choice.making)}>
          Week {lesson.weekNumber} · {lesson.title}
        </Button>
      ))}
    </LessonChoice>
  );
}

/** One box to say what to make: it opens that lesson, or asks which lesson was meant. */
export function AskBox(props: AskBoxProps) {
  const { text, type, submit, submitOnEnter, open, outcome } = useAsk(props);
  const hintId = useId();
  const { shownWeek } = props;
  const view = askView(outcome, text, hintId);
  const fieldState = { "aria-describedby": view.describedBy, "aria-invalid": view.invalid };
  return (
    <AskLayout>
      <form data-home="ask" onSubmit={submit}>
        <InputGroup className="rounded-2xl bg-card shadow-xs">
          <InputGroupTextarea
            {...FIELD}
            {...fieldState}
            value={text}
            onChange={(event) => type(event.target.value)}
            onKeyDown={submitOnEnter}
          />
          <InputGroupAddon align="block-end">
            {shownWeek && <WeekPicker shownWeek={shownWeek} teachingWeek={props.teachingWeek} weeks={props.weeks} />}
            <InputGroupButton {...SEND} variant={view.sendVariant}>
              <ArrowUpIcon />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
      {view.problem && <AskProblem id={hintId}>{view.problem}</AskProblem>}
      {view.choice && <LessonChoices choice={view.choice} onOpen={open} />}
    </AskLayout>
  );
}
