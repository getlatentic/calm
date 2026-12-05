import type { HomeAnswer } from "./homeAnswer";

export type HomeNotices = { openFailed: boolean; rateLimited: boolean; };

export type TopicsStatus = { empty: boolean; failed: boolean; loading: boolean; };

/** Which message follows a failed attempt to open a lesson: too many in the hour, or a plain failure. */
export function homeNotices(refusal: null | string | undefined, startFailed: boolean): HomeNotices {
  const rateLimited = refusal === "too_many_requests";
  return { rateLimited, openFailed: startFailed && !rateLimited };
}

export function topicsStatus(loading: boolean, failed: boolean, topicCount: number): TopicsStatus {
  return { loading, failed, empty: !loading && !failed && topicCount === 0 };
}

/** The topic list shows until a request has been asked, after which the answer carries the lessons. */
export function showsTopics(answer: HomeAnswer): boolean {
  return answer.kind === "notAskedYet";
}

/** The lesson being opened, while it opens. */
export function openingLesson(pending: boolean, variables: undefined | { planVersionId: string }): null | string {
  return pending ? (variables?.planVersionId ?? null) : null;
}
