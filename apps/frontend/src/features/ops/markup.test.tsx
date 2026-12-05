// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { OpsHealth } from "./api";

import { QueueSummary } from "./components/QueueSummary";

const base: OpsHealth = {
  runners: [{ runner: "r1", running: 1, slots: 4, started_at: "2026-11-01T10:00:00Z", online: true } as never],
  stopped_runners: 2,
  counts: { queued: 1, running: 1, failed: 0, succeeded: 5, cancelled: 0 },
  oldest_queued_age_seconds: 3,
  slots_per_runner: 4,
};

const htmlOf = (ui: React.ReactElement) => {
  const view = render(ui);
  const html = view.container.innerHTML;
  view.unmount();
  return html;
};

it("queue summary", () => {
  // The runner's start time is written in the machine's locale and time zone; the snapshot fixes it.
  vi.spyOn(Date.prototype, "toLocaleString").mockReturnValue("1 Nov 2026, 10:00");
  const out = [htmlOf(<QueueSummary health={base} />)];
  out.push(htmlOf(<QueueSummary health={{ ...base, runners: [], stopped_runners: 1 }} />));
  out.push(htmlOf(<QueueSummary health={{ ...base, stopped_runners: 0 }} />));
  expect(out).toMatchSnapshot();
});
