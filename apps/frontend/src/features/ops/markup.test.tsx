// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import type { OpsHealth } from "./api";
import { QueueSummary } from "./components/QueueSummary";

afterEach(cleanup);

const base: OpsHealth = {
  runners: [{ runner: "r1", running: 1, slots: 4, started_at: "2026-11-01T10:00:00Z", online: true } as never],
  stopped_runners: 2,
  counts: { queued: 1, running: 1, failed: 0, succeeded: 5, cancelled: 0 },
  oldest_queued_age_seconds: 3,
  slots_per_runner: 4,
};

it("queue summary", () => {
  const out = [
    render(<QueueSummary health={base} />).container.innerHTML,
  ];
  cleanup();
  out.push(render(<QueueSummary health={{ ...base, runners: [], stopped_runners: 1 }} />).container.innerHTML);
  cleanup();
  out.push(render(<QueueSummary health={{ ...base, stopped_runners: 0 }} />).container.innerHTML);
  expect(out).toMatchSnapshot();
});
