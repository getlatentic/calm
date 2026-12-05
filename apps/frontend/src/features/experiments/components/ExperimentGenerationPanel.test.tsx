import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { ExperimentExecution, ExperimentReadiness } from "../lib/experiments";

import { ExperimentGenerationPanel } from "./ExperimentGenerationPanel";

vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { children: ReactNode; href: string; }) => <a href={href}>{children}</a>,
}));


const READY: ExperimentReadiness = {
  lesson_approved: true,
  baseline_selected: true,
  h1_ready: true,
  base_pack_ready: false,
  learner_evidence_ready: true,
  h2_ready: true,
  h2_base_approved: true,
};
const execution = (
  status: string,
  hypothesis: "H1" | "H2",
  extra: Partial<ExperimentExecution> = {},
): ExperimentExecution => ({
  execution_id: "EXECUTION-1-ABCDEFGHIJKLMNOP",
  experiment_id: "EXP",
  hypothesis,
  attempt_number: 2,
  status,
  ...extra,
});

type Props = Parameters<typeof ExperimentGenerationPanel>[0];
function show(over: Partial<Props>) {
  const onGenerate = vi.fn();
  const onExport = vi.fn();
  const view = render(
    <ExperimentGenerationPanel
      baseHref="/research/experiments/EXP"
      hypothesis="H2"
      isExporting={false}
      isGenerating={false}
      latest={null}
      readiness={READY}
      onExport={onExport}
      onGenerate={onGenerate}
      {...over}
    />,
  );
  return { onGenerate, onExport, unmount: view.unmount };
}

it("waits for the teacher on H1 and offers no launch", () => {
  show({ hypothesis: "H1" });
  expect(screen.getByText("Awaiting the teacher")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("launches H2 once it is unblocked, and says why it is blocked otherwise", () => {
  const { onGenerate, unmount } = show({});
  fireEvent.click(screen.getByRole("button", { name: "Generate P0 / P1" }));
  expect(onGenerate).toHaveBeenCalledOnce();
  unmount();
  show({ readiness: { ...READY, learner_evidence_ready: false } });
  expect(screen.getByText("Collect learner evidence first.")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("shows live progress while generating", () => {
  show({
    latest: execution("running", "H2"),
    liveProgress: { type: "progress", flow: "generation", phase: "p", done: 1, total: 4, message: "Writing P1" },
  });
  expect(screen.getByText("Generating P0 / P1…")).toBeTruthy();
  expect(screen.getByText("1 / 4 · Writing P1")).toBeTruthy();
});

it("sends a partial failure to the conditions table instead of offering a re-run", () => {
  show({
    hypothesis: "H1",
    latest: execution("failed", "H1"),
    failedConditions: ["C1", "C2"],
  });
  expect(screen.getByText("C1, C2 failed")).toBeTruthy();
  expect(screen.getByText(/retry them in the conditions table/)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("lets H2 try again after a failed run, and sends H1's recovery to the teacher", () => {
  const { onGenerate, unmount } = show({ latest: execution("failed", "H2", { error_category: "persistence" }) });
  expect(screen.getByText(/Couldn't save the generated packs/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onGenerate).toHaveBeenCalledOnce();
  unmount();
  show({ hypothesis: "H1", latest: execution("failed", "H1") });
  expect(screen.getByText(/Ask the teacher to re-run/)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("shows H1's teacher gate until the class pack is accepted", () => {
  const { unmount } = show({ hypothesis: "H1", latest: execution("succeeded", "H1") });
  expect(screen.getByRole("link", { name: "Open review →" }).getAttribute("href")).toBe(
    "/research/experiments/EXP/results",
  );
  expect(screen.getByText(/C0–C3 are frozen/)).toBeTruthy();
  unmount();
  show({ hypothesis: "H1", latest: execution("succeeded", "H1"), readiness: { ...READY, base_pack_approved: true } });
  expect(screen.getByText("✓ Teacher accepted the class-level pack (C4).")).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
});

it("reports the export outcome beside the export button", () => {
  const { onExport, unmount } = show({ latest: execution("succeeded", "H2"), exportedPackets: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Export packets" }));
  expect(onExport).toHaveBeenCalledOnce();
  expect(screen.getByText("1 packet ready for raters")).toBeTruthy();
  unmount();
  show({ latest: execution("succeeded", "H2"), exportFailed: true });
  expect(screen.getByText("Couldn't export — try again.")).toBeTruthy();
});

it("asks before H2 replaces its generation, and never offers it on H1", () => {
  const { onGenerate, unmount } = show({ latest: execution("succeeded", "H2") });
  fireEvent.click(screen.getByRole("button", { name: "Re-generate (replaces current)" }));
  expect(screen.getByText(/Replace the current generation\?/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onGenerate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Re-generate (replaces current)" }));
  fireEvent.click(screen.getByRole("button", { name: "Re-generate" }));
  expect(onGenerate).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Re-generate (replaces current)" })).toBeTruthy();
  unmount();
  show({ hypothesis: "H1", latest: execution("succeeded", "H1") });
  expect(screen.queryByRole("button", { name: /Re-generate/ })).toBeNull();
});

it("treats a stale failed status as generated when its conditions succeeded", () => {
  show({
    hypothesis: "H1",
    latest: execution("failed", "H1", {
      condition_runs: [
        { condition_run_id: "CR", execution_id: "E", condition_code: "C0", hypothesis: "H1", status: "succeeded" },
      ],
    }),
  });
  expect(screen.getByText("C0–C3 generated")).toBeTruthy();
});
