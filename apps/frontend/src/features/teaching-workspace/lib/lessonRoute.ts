
/** Which lesson a teacher page belongs to, as far as its address says. */
export type LessonRoute =
  | { artefactId: string; kind: "pack"; }
  | { contentId: string; kind: "content"; }
  | { kind: "diagnostic"; planVersionId: string }
  | { kind: "lesson"; lessonPeriodId: string }
  | { kind: "plan"; planId: string };

const ROUTES: [RegExp, (id: string) => LessonRoute][] = [
  [
    /^\/app\/lessons\/([^/]+)/,
    (lessonPeriodId) => ({ kind: "lesson", lessonPeriodId }),
  ],
  // "new" and "manual" are the generator and the manual entry, which have no lesson yet.
  [
    /^\/app\/lesson-plan\/(?!new$|manual)([^/]+)$/,
    (planId) => ({ kind: "plan", planId }),
  ],
  [
    /^\/app\/content\/([^/]+)/,
    (contentId) => ({ kind: "content", contentId }),
  ],
  [
    /^\/app\/pack-reviews\/([^/]+)/,
    (artefactId) => ({ kind: "pack", artefactId }),
  ],
  [
    /^\/app\/diagnostics\/([^/]+)/,
    (planVersionId) => ({ kind: "diagnostic", planVersionId }),
  ],
];

/** An address a visitor typed can hold a ``%`` that is no escape: that address names no lesson. */
function decoded(segment: string, make: (id: string) => LessonRoute): LessonRoute | null {
  try {
    return make(decodeURIComponent(segment));
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
}

export function lessonRouteOf(pathname: string): LessonRoute | null {
  const hit = ROUTES.flatMap(([pattern, make]) => {
    const match = pattern.exec(pathname);
    return match ? [{ segment: match[1], make }] : [];
  }).at(0);
  return hit ? decoded(hit.segment, hit.make) : null;
}
