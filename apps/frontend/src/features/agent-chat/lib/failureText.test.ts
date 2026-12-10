import { expect, it } from "vitest";

import { failureReference, failureText } from "./failureText";

it("drops the exception's class and the tool-call wrapper, keeping what went wrong", () => {
  expect(
    failureText(
      "PlanDraftError: The agent could not finish a plan that passes the checks: Error executing tool start_draft: lesson-plan has a generator of its own and is not drafted",
    ),
  ).toBe(
    "The agent could not finish a plan that passes the checks: lesson-plan has a generator of its own and is not drafted",
  );
  expect(failureText("The model stopped answering.")).toBe("The model stopped answering.");
});

it("says a known failure code in plain words", () => {
  expect(failureText("writer_unavailable")).toBe(
    "The writer isn't running on this server, so nothing was written. Try again later.",
  );
});

it("names the job to quote, with when it ended", () => {
  expect(failureReference(null)).toBeNull();
  expect(failureReference({ job_id: "JOB-1", finished_at: null, created_at: null })).toBe("Ref JOB-1");
  expect(failureReference({ job_id: "JOB-1", finished_at: "2026-11-21T10:14:00Z", created_at: null })).toMatch(
    /^Ref JOB-1 · 21 Nov/,
  );
});

it("shortens a long job id to its prefix and eight characters", () => {
  expect(
    failureReference({ job_id: "JOB-7e6638a282b5417f983fd8c91bf5bfb5", finished_at: null, created_at: null }),
  ).toBe("Ref JOB-7e6638a2");
});
