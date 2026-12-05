import { expect, it } from "vitest";

import type { HomeAnswer } from "./homeAnswer";

import { homeNotices, openingLesson, showsTopics, topicsStatus } from "./homePage";

it("tells a rate limit from any other failure", () => {
  expect(homeNotices("too_many_requests", true)).toEqual({ rateLimited: true, openFailed: false });
  expect(homeNotices(null, true)).toEqual({ rateLimited: false, openFailed: true });
  expect(homeNotices(null, false)).toEqual({ rateLimited: false, openFailed: false });
});

it("calls the topic list empty only when loaded without error", () => {
  expect(topicsStatus(false, false, 0).empty).toBe(true);
  expect(topicsStatus(true, false, 0).empty).toBe(false);
  expect(topicsStatus(false, true, 0).empty).toBe(false);
  expect(topicsStatus(false, false, 2).empty).toBe(false);
});

it("shows topics only before a request is asked", () => {
  expect(showsTopics({ kind: "notAskedYet" })).toBe(true);
  expect(showsTopics({ kind: "noMatch" } as HomeAnswer)).toBe(false);
});

it("names the lesson only while it opens", () => {
  expect(openingLesson(true, { planVersionId: "p" })).toBe("p");
  expect(openingLesson(true, undefined)).toBeNull();
  expect(openingLesson(false, { planVersionId: "p" })).toBeNull();
});
