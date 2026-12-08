import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { usePathname, useRouter, useSearchParams } from "@/shared/router";

import { focusWeek, weekHref } from "../lib/focusWeek";

/** Choosing the week Home is about: it goes in the address, so a reload or a shared link keeps it. */
export function useWeekChoice(weeks: WeekRow[], teachingWeek: null | WeekRow) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (weekNumber: string) => {
    const week = focusWeek(weeks, weekNumber, null);
    if (week) {
      router.replace(weekHref(pathname, params, week, teachingWeek));
    }
  };
}
