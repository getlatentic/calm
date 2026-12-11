import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { usePathname, useRouter, useSearchParams } from "@/shared/router";

import { lessonHref } from "../lib/focusWeek";

/**
 * Choosing the lesson the ask box is about, and with it the week Home is about: both go in the
 * address, so a reload or a shared link keeps them.
 */
export function useLessonChoice(weeks: WeekRow[], teachingWeek: null | WeekRow) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (lessonId: string) => {
    const week = weeks.find((row) => row.lessons.some((lesson) => lesson.id === lessonId));
    if (week) {
      router.replace(lessonHref(pathname, params, { week, lessonId }, teachingWeek));
    }
  };
}
