// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { EvaluationRating, H1PacketDetail } from "../types";
import { H1RubricForm } from "./H1RubricForm";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("@/shared/router", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const CRITERIA = ["accuracy", "clarity"];

const packet = (
  existing_rating: EvaluationRating | null,
  flags: H1PacketDetail["major_issue_flags"] = []
): H1PacketDetail => ({
  evaluation_packet_id: "EP-1",
  packet_code: "H1-001",
  hypothesis: "H1",
  status: "assigned",
  objectives: [],
  reference_sheet: {
    curriculum_objectives: [],
    entry_behaviour: [],
    lesson_sequence: [],
    instructional_materials: [],
    evaluation: [],
  },
  candidate_pack: { scope: "class_level", manifest: { steps: [] } },
  rubric: CRITERIA.map((id) => ({
    criterion_id: id,
    label: id,
    description: id,
    scale_min: 1,
    scale_max: 5,
  })),
  major_issue_flags: flags,
  existing_rating,
});

it("shows a saved rating's scores", () => {
  render(
    <H1RubricForm
      detail={packet({
        rating_id: "R-1",
        evaluation_packet_id: "EP-1",
        rater_id: "RT-1",
        hypothesis: "H1",
        overall_score: 3.5,
        rubric_scores: { accuracy: 4, clarity: 3 },
      })}
      isSaving={false}
      onSubmit={async () => {}}
    />
  );

  expect(screen.getByText("Score locked ✓")).toBeTruthy();
  expect(screen.getAllByText(/\/ 5$/).map((cell) => cell.textContent)).toEqual(["4 / 5", "3 / 5"]);
});

it("saves a new rating and then reads as saved, keeping the comment on screen", async () => {
  const onSubmit = vi.fn(async () => {});
  render(<H1RubricForm detail={packet(null)} isSaving={false} onSubmit={onSubmit} />);

  // One scale per criterion, in rubric order.
  fireEvent.click(screen.getAllByRole("button", { name: "4 Strong" })[0]);
  fireEvent.click(screen.getAllByRole("button", { name: "3 Adequate" })[1]);
  fireEvent.click(screen.getByRole("button", { name: /Add comments/ }));
  fireEvent.change(screen.getByPlaceholderText("Strengths"), { target: { value: "Clear steps." } });
  await waitFor(() => expect(screen.getByText("Unsaved changes")).toBeTruthy());

  fireEvent.click(screen.getByRole("button", { name: "Save rating" }));

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ rubric_scores: { accuracy: 4, clarity: 3 } })
    )
  );
  await waitFor(() => expect(screen.getByText(/^Saved at/)).toBeTruthy());
  expect(screen.queryByText("Unsaved changes")).toBeNull();
  expect((screen.getByPlaceholderText("Strengths") as HTMLTextAreaElement).value).toBe(
    "Clear steps."
  );
});

const SAVED_RATING: EvaluationRating = {
  rating_id: "R-1",
  evaluation_packet_id: "EP-1",
  rater_id: "RT-1",
  hypothesis: "H1",
  overall_score: 3.5,
  rubric_scores: { accuracy: 4, clarity: 3 },
};

const scoreBoth = () => {
  fireEvent.click(screen.getAllByRole("button", { name: "4 Strong" })[0]);
  fireEvent.click(screen.getAllByRole("button", { name: "3 Adequate" })[1]);
};

it("opens the next note from a locked rating only when there is one", () => {
  const { rerender } = render(
    <H1RubricForm detail={packet(SAVED_RATING)} isSaving={false} onSubmit={async () => {}} />
  );
  expect(screen.queryByRole("button", { name: "Open next revision note" })).toBeNull();

  rerender(
    <H1RubricForm
      detail={packet(SAVED_RATING)}
      isSaving={false}
      nextPacketHref="/next"
      onSubmit={async () => {}}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Open next revision note" }));
  expect(router.push).toHaveBeenCalledWith("/next");
});

it("keeps saving off until every criterion has a score, and says why", () => {
  render(<H1RubricForm detail={packet(null)} isSaving={false} onSubmit={async () => {}} />);

  expect(screen.getByText("Select a score for each criterion before saving")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Save rating" }) as HTMLButtonElement).disabled).toBe(
    true
  );

  fireEvent.click(screen.getAllByRole("button", { name: "4 Strong" })[0]);
  expect((screen.getByRole("button", { name: "Save rating" }) as HTMLButtonElement).disabled).toBe(
    true
  );
});

it("saves and moves on to the next note, then offers to open it again", async () => {
  const onSubmit = vi.fn(async () => {});
  render(
    <H1RubricForm
      detail={packet(null)}
      isSaving={false}
      nextPacketHref="/next"
      onSubmit={onSubmit}
    />
  );

  scoreBoth();
  await waitFor(() => expect(screen.getByText("Unsaved changes")).toBeTruthy());
  fireEvent.click(screen.getByRole("button", { name: "Save & open next revision note" }));

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/next"));
  await waitFor(() =>
    expect(
      screen.getByText("This rating is saved. Open the next revision note when you are ready.")
    ).toBeTruthy()
  );
  expect(screen.queryByRole("button", { name: /^Save/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Open next revision note" }));
  await waitFor(() => expect(router.push).toHaveBeenCalledTimes(2));
});

it("sends the detail of 'other' only while 'other' is ticked", async () => {
  const onSubmit = vi.fn(async () => {});
  const flags = [
    { key: "wrong", label: "Wrong content" },
    { key: "other", label: "Other" },
  ];
  render(<H1RubricForm detail={packet(null, flags)} isSaving={false} onSubmit={onSubmit} />);

  scoreBoth();
  fireEvent.click(screen.getByRole("checkbox", { name: "Other" }));
  fireEvent.change(screen.getByPlaceholderText("Describe the other issue"), {
    target: { value: "Missing diagram" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Wrong content" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Other" }));
  await waitFor(() => expect(screen.queryByPlaceholderText("Describe the other issue")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Save rating" }));

  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  const [{ notes }] = onSubmit.mock.calls[0] as unknown as [
    { notes: { major_issues: string[]; major_issue_other?: string } },
  ];
  expect(notes.major_issues).toEqual(["wrong"]);
  expect(notes.major_issue_other).toBeUndefined();
});
