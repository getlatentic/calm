import type { Idea } from "@/features/class-home/lib/homeIdeas";
import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { homeSubtitle } from "@/features/class-home/lib/homeHeading";
import { homeIdeas, weekNow } from "@/features/class-home/lib/homeIdeas";
import { weekRows } from "@/features/class-landing/lib/weeks";

import type { GuestClass } from "../api/guestClass";

/** What the guest's Home shows before their class exists: the same lines a new class's Home shows. */
export type GuestHomeFacts = { ideas: Idea[]; subtitle: string; week: null | WeekRow };

const NOTHING_YET = { approved: new Set<string>(), drafted: new Set<string>() };

/** A new class's Home, from the template it will be copied from: nothing planned, nothing made. */
export function guestHomeFacts(guestClass: GuestClass): GuestHomeFacts {
  const weeks = weekRows(guestClass.scheme);
  const week = weekNow(weeks, NOTHING_YET) ?? null;
  return {
    subtitle: homeSubtitle(`${guestClass.class_name} ${guestClass.subject_name}`, guestClass.term),
    week,
    ideas: homeIdeas({ ...NOTHING_YET, weeks, week, made: new Map(), materials: [] }),
  };
}

/** Held blank while the class is looked up, so the heading does not move when it arrives. */
const LOOKING_UP = "\u00a0";

/** The line under the heading: the class and term, a blank while looking, else what a guest gets. */
export function guestSubtitle(facts: GuestHomeFacts | null, looking: boolean): string {
  if (facts) {
    return facts.subtitle;
  }
  return looking ? LOOKING_UP : "Lesson plans, slides and class tests.";
}
