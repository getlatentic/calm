import { type FormEvent, type KeyboardEvent, useState } from "react";

import type { AskOutcome } from "../lib/askView";
import type { AskFocus } from "../lib/focusWeek";
import type { MaterialType } from "../lib/homeIdeas";

import { askedFor, askHref, type LessonMatch, type Making, resolveAsk } from "../lib/askIntent";
import { useArrivingDraft } from "./useArrivingDraft";

type AskInputs = {
  focus: AskFocus;
  /** Goes where the ask leads, with Home's exit. */
  leave: (href: string) => void;
  materials: MaterialType[];
};

/** The ask box: what is typed, and opening the lesson it names, or asking which one. */
export function useAsk({ focus, materials, leave }: AskInputs) {
  // Typed before Home opened, while the visitor's class was still being made.
  const arrived = useArrivingDraft();
  const [text, setText] = useState(arrived ?? "");
  const [outcome, setOutcome] = useState<AskOutcome>({ kind: "idle" });

  // What she asked for is said in the lesson's chat, which shows her words.
  const open = (lesson: LessonMatch, making: Making) => {
    leave(askHref(lesson, askedFor(lesson, making, text.trim())));
  };

  const send = () => {
    if (!text.trim()) {
      setOutcome({ kind: "empty" });
      return;
    }
    const result = resolveAsk(
      text,
      focus.weeks,
      { week: focus.shownWeek?.number ?? null, lessonId: focus.shownLesson?.id },
      materials,
    );
    if (result.kind === "lesson") {
      open(result.lesson, result.making);
    } else {
      setOutcome(result);
    }
  };

  const type = (next: string) => {
    setText(next);
    if (outcome.kind !== "idle") {
      setOutcome({ kind: "idle" });
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  const submitOnEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }
    event.preventDefault();
    send();
  };

  return { text, type, send, submit, submitOnEnter, outcome, open };
}
