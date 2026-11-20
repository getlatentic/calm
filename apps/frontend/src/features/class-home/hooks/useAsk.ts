import { useState } from "react";

import type { WeekRow } from "@/features/class-landing/lib/weeks";
import { useRouter } from "@/shared/router";

import { askHref, resolveAsk, type LessonMatch, type Making } from "../lib/askIntent";
import type { MaterialType } from "../lib/homeIdeas";

/** What the box shows under itself after a send: lessons to choose from, or why nothing opened. */
export type AskOutcome =
  | { kind: "idle" }
  | { kind: "empty" }
  | { kind: "none" }
  | { kind: "choose"; lessons: LessonMatch[]; making: Making };

type AskInputs = {
  weeks: WeekRow[];
  /** The week "this week" means. */
  teachingWeek: WeekRow | null;
  materials: MaterialType[];
  /** The lessons with a plan drafted or approved: asking for their plan opens the lesson. */
  planned: Set<string>;
};

/** The ask box: what is typed, and opening the lesson it names, or asking which one. */
export function useAsk({ weeks, teachingWeek, materials, planned }: AskInputs) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<AskOutcome>({ kind: "idle" });

  const open = (lesson: LessonMatch, making: Making) => router.push(askHref(lesson, making, planned));

  const send = () => {
    if (!text.trim()) return setOutcome({ kind: "empty" });
    const result = resolveAsk(text, weeks, teachingWeek?.number ?? null, materials);
    if (result.kind === "lesson") return open(result.lesson, result.making);
    setOutcome(result.kind === "none" ? { kind: "none" } : result);
  };

  const type = (next: string) => {
    setText(next);
    if (outcome.kind !== "idle") setOutcome({ kind: "idle" });
  };

  return { text, type, send, outcome, open };
}
