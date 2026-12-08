import { type FormEvent, type KeyboardEvent, useState } from "react";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { rememberAsk } from "@/features/agent-chat/lib/chatRequest";

import type { AskOutcome } from "../lib/askView";
import type { MaterialType } from "../lib/homeIdeas";

import { askHref, type LessonMatch, type Making, resolveAsk } from "../lib/askIntent";

type AskInputs = {
  /** Goes where the ask leads, with Home's exit. */
  leave: (href: string) => void;
  materials: MaterialType[];
  /** The week the box shows: what "this week", or an ask naming no week or topic, is about. */
  shownWeek: null | WeekRow;
  weeks: WeekRow[];
};

/** The ask box: what is typed, and opening the lesson it names, or asking which one. */
export function useAsk({ weeks, shownWeek, materials, leave }: AskInputs) {
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<AskOutcome>({ kind: "idle" });

  // What she asked for is said in the lesson's chat about it, which shows her words.
  const open = (lesson: LessonMatch, making: Making) => {
    const said = text.trim();
    if (making.kind === "plan") {
      rememberAsk(lesson.id, said || `Plan ${lesson.title}`);
    } else {
      rememberAsk(lesson.id, said || `Make the ${making.label.toLowerCase()}`, making.type);
    }
    leave(askHref(lesson, making));
  };

  const send = () => {
    if (!text.trim()) {
      setOutcome({ kind: "empty" });
      return;
    }
    const result = resolveAsk(text, weeks, shownWeek?.number ?? null, materials);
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
