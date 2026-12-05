// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { EvaluationH2StoredSectionScore, H2PacketDetail } from "../types";
import { H2RubricForm } from "./H2RubricForm";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("@/shared/router", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const scores = (value: number): EvaluationH2StoredSectionScore => ({
  learner_state_suitability: value,
  scaffolding_appropriateness: value,
  challenge_calibration: value,
  misconception_support: null,
  objective_preservation: value,
  section_score: value,
});

/** One section, two blinded candidates, and the rater's saved scores and comment. */
const PACKET: H2PacketDetail = {
  evaluation_packet_id: "EP-2",
  packet_code: "H2-001",
  hypothesis: "H2",
  status: "assigned",
  objectives: [{ lesson_objective_id: "lop01", objective_text: "Identify improper fractions" }],
  focal_learner: { focal_case_type: "partial", mastered_sections: [] },
  candidates: ["A", "B"].map((label, index) => ({
    candidate_id: `CAND-${label}`,
    label: `Candidate ${label}`,
    display_order: index,
    pack: { manifest: { steps: [] } },
  })),
  sections: [
    {
      section_id: "SEC-1",
      step_id: "s1",
      title: "Improper fractions",
      lesson_objective_id: "lop01",
      objective_text: "Identify improper fractions",
      candidate_steps: {
        "CAND-A": { step_id: "s1", title: "Improper fractions", blocks: [] },
        "CAND-B": { step_id: "s1", title: "Improper fractions", blocks: [] },
      },
    },
  ],
  rubric: [],
  existing_rating: {
    rating_id: "R-2",
    evaluation_packet_id: "EP-2",
    rater_id: "RT-1",
    hypothesis: "H2",
    overall_score: 3.5,
    rubric_scores: {},
    section_scores: { "SEC-1": { "CAND-A": scores(4), "CAND-B": scores(3) } },
    notes: { strengths: "Stays on the objective." },
    updated_at: "2026-09-27T10:00:00Z",
  },
};

const openComments = () => fireEvent.click(screen.getByRole("button", { name: /Add comments/ }));
const strengths = () => (screen.getByPlaceholderText("Strengths") as HTMLTextAreaElement).value;

it("opens a saved rating with its scores and comment filled in", () => {
  render(<H2RubricForm detail={PACKET} isSaving={false} onSubmit={async () => {}} />);

  expect(screen.getAllByText("4 Good")).toHaveLength(4);
  expect(screen.getAllByText("3 Adequate")).toHaveLength(4);

  fireEvent.click(screen.getByRole("button", { name: "Finalize rating" }));
  openComments();
  expect(strengths()).toBe("Stays on the objective.");
  expect(screen.getByText(/^Saved at/)).toBeTruthy();
});

it("saves a changed score and then reads as saved, keeping the comment", async () => {
  const onSubmit = vi.fn<ComponentProps<typeof H2RubricForm>["onSubmit"]>(async () => {});
  render(<H2RubricForm detail={PACKET} isSaving={false} onSubmit={onSubmit} />);

  fireEvent.click(screen.getAllByRole("button", { name: "5 Excellent" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Finalize rating" }));
  await waitFor(() => expect(screen.getByText("Unsaved changes")).toBeTruthy());

  fireEvent.click(screen.getByRole("button", { name: "Save rating" }));

  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  const saved = onSubmit.mock.calls[0][0].candidate_section_scores.map((row) => [
    row.candidate_id,
    row.section_scores[0].learner_state_suitability,
  ]);
  expect(saved).toEqual([
    ["CAND-A", 5],
    ["CAND-B", 3],
  ]);
  await waitFor(() => expect(screen.getByText(/^Saved at/)).toBeTruthy());
  expect(screen.queryByText("Unsaved changes")).toBeNull();
  openComments();
  expect(strengths()).toBe("Stays on the objective.");
});

/** Two sections and two candidates, nothing rated; candidate B has no step in section 2. */
const FRESH: H2PacketDetail = {
  ...PACKET,
  sections: [
    PACKET.sections[0],
    {
      ...PACKET.sections[0],
      section_id: "SEC-2",
      step_id: "s2",
      title: "Mixed numbers",
      candidate_steps: { "CAND-A": PACKET.sections[0].candidate_steps["CAND-A"], "CAND-B": null },
    },
  ],
  existing_rating: null,
};

const rateEverything = () =>
  screen.getAllByRole("button", { name: "3 Adequate" }).forEach((button) => fireEvent.click(button));

it("keeps the scoring controls hidden until the rater asks for them", () => {
  render(<H2RubricForm detail={FRESH} isSaving={false} onSubmit={async () => {}} />);

  expect(screen.queryByRole("button", { name: "3 Adequate" })).toBeNull();
  expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(
    true
  );
  fireEvent.click(screen.getByRole("button", { name: "Rate this section" }));
  expect(screen.getAllByRole("button", { name: "3 Adequate" })).toHaveLength(10);
});

it("warns when a section is unfinished, and lets the rater skip it", () => {
  render(<H2RubricForm detail={FRESH} isSaving={false} onSubmit={async () => {}} />);

  fireEvent.click(screen.getByRole("button", { name: "Next section" }));
  expect(screen.getByText(/This section is not fully rated yet/)).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
  expect(screen.queryByText(/This section is not fully rated yet/)).toBeNull();
  expect(screen.getByRole("button", { name: "Finalize rating" })).toBeTruthy();
  expect(screen.getByText("No section from this candidate")).toBeTruthy();
});

it("clears the warning once the rater leaves the section", () => {
  render(<H2RubricForm detail={FRESH} isSaving={false} onSubmit={async () => {}} />);

  fireEvent.click(screen.getByRole("button", { name: "Next section" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));

  expect(screen.queryByText(/This section is not fully rated yet/)).toBeNull();
});

it("counts a section rated once its scores are left behind, and blocks saving the rest", () => {
  const onSubmit = vi.fn(async () => {});
  render(<H2RubricForm detail={FRESH} isSaving={false} onSubmit={onSubmit} />);

  fireEvent.click(screen.getByRole("button", { name: "Rate this section" }));
  rateEverything();
  fireEvent.click(screen.getByRole("button", { name: "Next section" }));
  fireEvent.click(screen.getByRole("button", { name: "Finalize rating" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));

  expect(screen.getByText("1 of 2 sections rated")).toBeTruthy();
  expect(screen.getByText("Rated")).toBeTruthy();
  expect(screen.getByText("Needs rating")).toBeTruthy();
  expect(screen.getByText(/Finish these sections before saving: Mixed numbers/)).toBeTruthy();
  expect(screen.getByText("Finish every candidate's section scores before saving")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Save rating" }) as HTMLButtonElement).disabled).toBe(
    true
  );

  fireEvent.submit(screen.getByRole("button", { name: "Save rating" }).closest("form") as HTMLElement);
  expect(onSubmit).not.toHaveBeenCalled();
});

it("returns to a section from the checklist with its progress kept", () => {
  render(<H2RubricForm detail={FRESH} isSaving={false} onSubmit={async () => {}} />);

  fireEvent.click(screen.getByRole("button", { name: "Rate this section" }));
  fireEvent.click(screen.getAllByRole("button", { name: "3 Adequate" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Next section" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
  fireEvent.click(screen.getByRole("button", { name: "Finalize rating" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
  fireEvent.click(screen.getByRole("button", { name: /Improper fractions/ }));

  expect(screen.getAllByText(/In progress · Candidate A pending/).length).toBeGreaterThan(0);
  expect(screen.getAllByRole("button", { name: "3 Adequate" })).toHaveLength(10);
});

it("saves everything and moves on to the next note", async () => {
  const onSubmit = vi.fn<ComponentProps<typeof H2RubricForm>["onSubmit"]>(async () => {});
  render(
    <H2RubricForm detail={PACKET} isSaving={false} nextPacketHref="/next" onSubmit={onSubmit} />
  );

  fireEvent.click(screen.getAllByRole("button", { name: "5 Excellent" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Finalize rating" }));
  await waitFor(() => expect(screen.getByText("Unsaved changes")).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Save & open next revision note" }));

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/next"));
  await waitFor(() =>
    expect(
      screen.getByText("This rating is saved. Open the next revision note when you are ready.")
    ).toBeTruthy()
  );
});
