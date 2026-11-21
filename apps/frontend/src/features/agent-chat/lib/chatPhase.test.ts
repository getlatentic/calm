import { expect, it } from "vitest";

import type { JobStatus } from "@/shared/api/jobs";

import { chatPhase, draftEnd } from "./chatPhase";

it("writing first, then the plan, then how a draft ended, else nothing yet", () => {
  expect(chatPhase({ writing: true, hasPlan: true, ended: "failed" })).toBe("writing");
  expect(chatPhase({ writing: false, hasPlan: true, ended: "stopped" })).toBe("done");
  expect(chatPhase({ writing: false, hasPlan: false, ended: "failed" })).toBe("failed");
  expect(chatPhase({ writing: false, hasPlan: false, ended: "stopped" })).toBe("stopped");
  expect(chatPhase({ writing: false, hasPlan: false, ended: null })).toBe("idle");
});

const job = (state: JobStatus["state"]) => ({ state }) as JobStatus;

it("a stopped job reads as stopped, a failed one as failed, and this page's request speaks first", () => {
  expect(draftEnd(job("cancelled"), null)).toBe("stopped");
  expect(draftEnd(job("failed"), null)).toBe("failed");
  expect(draftEnd(job("succeeded"), null)).toBeNull();
  expect(draftEnd(null, null)).toBeNull();
  expect(draftEnd(job("succeeded"), new Error('{"detail":"job_cancelled"}'))).toBe("stopped");
  expect(draftEnd(job("cancelled"), new Error('{"detail":"not_your_class"}'))).toBe("failed");
});
