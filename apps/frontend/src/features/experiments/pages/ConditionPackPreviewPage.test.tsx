// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ConditionPackPreviewPage } from "./ConditionPackPreviewPage";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false },
  manifest: { data: undefined as unknown, isLoading: false, isError: false },
  search: "",
  pdfPending: false,
}));
const replace = vi.hoisted(() => vi.fn());
const downloadPdf = vi.hoisted(() => vi.fn());

vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
  usePathname: () => "/research/experiments/EXP/c1",
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("../hooks/useDownloadLessonPlanPdf", () => ({
  useDownloadPackPdf: () => ({ isPending: state.pdfPending, mutate: downloadPdf }),
}));
vi.mock("@/features/study-review/usePackManifest", () => ({ usePackManifest: () => state.manifest }));
vi.mock("@/features/study-review/Part1Review", () => ({
  Part1Review: ({ noteId }: { noteId: string }) => <div>Part1Review {noteId}</div>,
}));
vi.mock("../components/JourneyPack", () => ({ JourneyPack: () => <div>JourneyPack</div> }));

beforeEach(() => {
  vi.clearAllMocks();
  state.experiment = { data: undefined, isLoading: false };
  state.manifest = { data: { sections: [] }, isLoading: false, isError: false };
  state.search = "";
  state.pdfPending = false;
});
afterEach(cleanup);

const run = (code: string, status: string, artefact: string) => ({
  condition_run_id: `${code}-${artefact}`,
  execution_id: "E",
  condition_code: code,
  hypothesis: "H1",
  status,
  artefact_id: artefact,
});
const draw = (attempt: number, artefact: string) => ({
  execution_id: `E${attempt}`,
  hypothesis: "H1",
  attempt_number: attempt,
  status: "succeeded",
  condition_runs: [run("C1", "succeeded", artefact)],
});
const withExecutions = (executions: object[], planVersionId: string | null = "PV") => {
  state.experiment = { data: { plan_version_id: planVersionId, executions }, isLoading: false };
};
const open = (code = "c1") => render(<ConditionPackPreviewPage experimentId="EXP" conditionCode={code} />);

it("rejects a code that is not an H1 condition", () => {
  withExecutions([draw(1, "AT-1")]);
  open("c4");
  expect(screen.getByRole("heading", { name: "Unknown condition" })).toBeTruthy();
});

it("says when the experiment is loading or missing", () => {
  state.experiment = { data: undefined, isLoading: true };
  open();
  expect(screen.getByRole("status", { name: /Loading experiment/ })).toBeTruthy();
  cleanup();
  state.experiment = { data: undefined, isLoading: false };
  open();
  expect(screen.getByText("Experiment not found.")).toBeTruthy();
});

it("points to the Test tab when the condition has no succeeded run", () => {
  withExecutions([]);
  open();
  expect(screen.getByRole("heading", { name: "C1 hasn't been generated yet" })).toBeTruthy();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/research/experiments/EXP/run");
});

it("names the artefact when its pack fails to load", () => {
  withExecutions([draw(1, "AT-1")]);
  state.manifest = { data: undefined, isLoading: false, isError: true };
  open();
  expect(screen.getByText("Artefact: AT-1")).toBeTruthy();
});

it("shows the latest draw, and lets the researcher pick another", () => {
  withExecutions([draw(1, "AT-1"), draw(2, "AT-2")]);
  open();
  expect(screen.getByText("Part1Review AT-2")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "1" }));
  expect(replace).toHaveBeenCalledWith("/research/experiments/EXP/c1?draw=1");
});

it("shows the draw the query names, and no picker for a single draw", () => {
  withExecutions([draw(1, "AT-1"), draw(2, "AT-2")]);
  state.search = "draw=1";
  open();
  expect(screen.getByText("Part1Review AT-1")).toBeTruthy();
  cleanup();
  withExecutions([draw(1, "AT-1")]);
  open();
  expect(screen.queryByText("Draw")).toBeNull();
});

it("falls back to the journey pack when the experiment has no plan version, and exports the PDF", () => {
  withExecutions([draw(1, "AT-1")], null);
  open();
  expect(screen.getByText("JourneyPack")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "PDF" }));
  expect(downloadPdf).toHaveBeenCalledWith("AT-1");
});

it("disables the PDF button while it exports", () => {
  withExecutions([draw(1, "AT-1")]);
  state.pdfPending = true;
  open();
  expect(screen.getByRole("button", { name: "Exporting…" }).hasAttribute("disabled")).toBe(true);
});
