import { Navigate, useLocation, useParams, useSearchParams } from "react-router";

import { NotFoundLayout, NoticeLink, NoticeTitle } from "./NoticePages";

/**
 * Redirect components for legacy paths (pre-/research URL space) and
 * param-carrying shortcuts. Each mirrors a `redirect()` page that lived under
 * Next's `src/app/`.
 */

/** Static redirect that carries the query string along. */
export function NavigateWithSearch({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate replace to={`${to}${search}`} />;
}

/** `/experiments/:experimentId` → the researcher experiment detail. */
export function LegacyExperimentRedirect() {
  const { experimentId = "" } = useParams();
  return <Navigate replace to={`/research/experiments/${experimentId}`} />;
}

/** `/lesson-plan/:planId` → the generator editing that plan under the teacher routes. */
export function LegacyLessonPlanRedirect() {
  const { planId = "" } = useParams();
  const { search } = useLocation();
  return <Navigate replace to={`/app/lesson-plan/${planId}${search}`} />;
}

/** `/experiments/setup/:schoolId(?tab=…)` → research setup, query preserved. */
export function LegacySchoolSetupRedirect() {
  const { schoolId = "" } = useParams();
  const { search } = useLocation();
  return <Navigate replace to={`/admin/schools/${schoolId}${search}`} />;
}

/** `/admin/schools/:schoolId` → its details tab (query preserved). */
export function SchoolSetupDetailsRedirect() {
  const { schoolId = "" } = useParams();
  const { search } = useLocation();
  return <Navigate replace to={`/admin/schools/${schoolId}/details${search}`} />;
}

/** `/research/h1/:experimentId` → the experiment's H1 lab (same for H2). */
export function HypothesisLabRedirect({ hypothesis }: { hypothesis: "h1" | "h2" }) {
  const { experimentId = "" } = useParams();
  return <Navigate replace to={`/research/experiments/${experimentId}/${hypothesis}`} />;
}

/** Unmatched paths — Next served its default 404 here. */
export function NotFoundRoute() {
  return (
    <NotFoundLayout>
      <NoticeTitle>Page not found</NoticeTitle>
      <p>
        Nothing lives at this address. <NoticeLink href="/app">Go to the workspace</NoticeLink>.
      </p>
    </NotFoundLayout>
  );
}

/** An old plan-making address, which named the lesson in `session_id`, → the page for that lesson. */
export function LessonPlanEntryRedirect({ to }: { to: (lessonPeriodId: string) => string }) {
  const [params] = useSearchParams();
  const lessonPeriodId = params.get("session_id");
  const target = lessonPeriodId ? to(lessonPeriodId) : "/app/lessons";
  return <Navigate replace to={target} />;
}

/** An old address that named the lesson in its path → the page for that lesson. */
export function LessonPlanPathRedirect({ to }: { to: (lessonPeriodId: string) => string }) {
  const { sessionId = "" } = useParams();
  return <Navigate replace to={to(sessionId)} />;
}

/**
 * An old address under ``from``, sent to the same page under ``to``: the rest of the path, the
 * query and the hash are kept, so links and bookmarks from before the move still open.
 */
export function MovedTo({ from, to }: { from: string; to: string }) {
  const { pathname, search, hash } = useLocation();
  const target = `${to}${pathname.slice(from.length)}${search}${hash}`;
  return <Navigate replace to={target} />;
}
