/** The one sidebar the teacher's frame shows. */
export type SidebarChoice =
  { kind: "admin" } | { kind: "class" } | { kind: "empty" } | { kind: "lesson"; lessonPeriodId: string };

export type SidebarFacts = {
  classesLoading: boolean;
  hasClass: boolean;
  inChat: boolean;
  isAdmin: boolean;
  /** The lesson the teacher was last in, kept while the next page's lesson is found. */
  lastLesson: null | string;
  lessonPeriodId: null | string;
  /** The page's lesson is still being found. */
  lessonResolving: boolean;
};

/**
 * Which sidebar to show, first match wins: nothing while the classes load; for a person with no
 * class, the admin pages or nothing; inside a lesson (not a chat), that lesson, or the last one
 * while this one is found; otherwise the class.
 */
export function chooseSidebar(facts: SidebarFacts): SidebarChoice {
  if (facts.classesLoading) {
    return { kind: "empty" };
  }
  if (!facts.hasClass) {
    return facts.isAdmin ? { kind: "admin" } : { kind: "empty" };
  }
  if (facts.inChat) {
    return { kind: "class" };
  }
  if (facts.lessonResolving) {
    return facts.lastLesson ? { kind: "lesson", lessonPeriodId: facts.lastLesson } : { kind: "empty" };
  }
  if (facts.lessonPeriodId) {
    return { kind: "lesson", lessonPeriodId: facts.lessonPeriodId };
  }
  return { kind: "class" };
}
