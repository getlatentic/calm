import { expect, it } from "vitest";

import type { SessionStatus, StudySession } from "@/features/self-study/api/selfStudy";

import { resolveSessionPage } from "./sessionPageView";

const session = (status: SessionStatus) => ({ status }) as StudySession;

it("waits while loading, even when a session is held", () => {
  expect(resolveSessionPage({ isLoading: true, isError: false, session: session("ready") })).toEqual({
    kind: "loading",
  });
});

it("is not found on an error or with no session", () => {
  expect(resolveSessionPage({ isLoading: false, isError: true, session: session("ready") })).toEqual({
    kind: "notFound",
  });
  expect(resolveSessionPage({ isLoading: false, isError: false, session: undefined })).toEqual({ kind: "notFound" });
});

it("reads a ready session", () => {
  const ready = session("ready");
  expect(resolveSessionPage({ isLoading: false, isError: false, session: ready })).toEqual({
    kind: "reading",
    session: ready,
  });
});

it.each(["writing", "failed"] as const)("prepares a session that is %s", (status) => {
  const waiting = session(status);
  expect(resolveSessionPage({ isLoading: false, isError: false, session: waiting })).toEqual({
    kind: "preparing",
    session: waiting,
  });
});
