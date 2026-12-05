import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type { EvaluationPacketQueueItem, H1PacketDetail, H2PacketDetail } from "../types";

import { RaterPacketPage } from "./RaterPacketPage";

const hooks = vi.hoisted(() => ({
  session: vi.fn(),
  packet: vi.fn(),
  queue: vi.fn(),
  save: vi.fn(),
  h1: vi.fn(),
  h2: vi.fn(),
}));
vi.mock("../hooks/useRaterSession", () => ({ useRaterSession: hooks.session }));
vi.mock("../hooks/useEvaluation", () => ({
  useEvaluationPacket: hooks.packet,
  useEvaluationQueue: hooks.queue,
  useSaveEvaluationRating: hooks.save,
  useDownloadH1Worksheet: hooks.h1,
  useDownloadH2Worksheet: hooks.h2,
}));
vi.mock("@/shared/router", () => ({
  Link: ({
    href,
    className,
    children,
    onClick,
  }: {
    children: ReactNode;
    className?: string;
    href: string;
    onClick?: () => void;
  }) => (
    <a className={className} href={href} onClick={onClick}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const H1: H1PacketDetail = {
  evaluation_packet_id: "EP-1",
  packet_code: "H1-001",
  hypothesis: "H1",
  status: "assigned",
  candidate_label: "Candidate B",
  lesson_title: "Fractions",
  objectives: [{ lesson_objective_id: "lop01", objective_text: "Add like fractions" }],
  reference_sheet: {
    subject: "Maths",
    grade: "JSS1",
    topic: "Fractions",
    subtopic: "Adding",
    term: "Term 1",
    week: 3,
    curriculum_objectives: [],
    entry_behaviour: [],
    lesson_sequence: [],
    instructional_materials: [],
    evaluation: [],
  },
  candidate_pack: { scope: "class_level", manifest: { steps: [] } },
  rubric: [{ criterion_id: "accuracy", label: "accuracy", description: "accuracy", scale_min: 1, scale_max: 5 }],
  major_issue_flags: [],
  existing_rating: null,
};

const H2: H2PacketDetail = {
  evaluation_packet_id: "EP-1",
  packet_code: "H2-001",
  hypothesis: "H2",
  status: "assigned",
  lesson_title: "Fractions",
  objectives: [{ lesson_objective_id: "lop01", objective_text: "Add like fractions" }],
  focal_learner: { focal_case_type: "partial", mastered_sections: [] },
  candidates: ["A", "B"].map((label, index) => ({
    candidate_id: `CAND-${label}`,
    label: `Candidate ${label}`,
    display_order: index,
    pack: { manifest: { steps: [] } },
  })),
  sections: [],
  rubric: [],
  existing_rating: null,
};

const rating = {
  rating_id: "R",
  evaluation_packet_id: "EP-0",
  rater_id: "RT-1",
  hypothesis: "H1" as const,
  overall_score: 4,
  rubric_scores: {},
};
const QUEUE: EvaluationPacketQueueItem[] = [
  { evaluation_packet_id: "EP-0", packet_code: "H1-000", hypothesis: "H1", status: "rated", rating },
  { evaluation_packet_id: "EP-1", packet_code: "H1-001", hypothesis: "H1", status: "assigned" },
  { evaluation_packet_id: "EP-2", packet_code: "H1-002", hypothesis: "H1", status: "assigned" },
];

const pending = { isPending: false, mutateAsync: vi.fn(() => Promise.resolve(undefined)) };
function arrange({
  session = { rater_id: "RT-1", display_name: "Ada" },
  hydrated = true,
  packet = { data: H1 } as { data?: H1PacketDetail | H2PacketDetail; isError?: boolean },
} = {}) {
  hooks.session.mockReturnValue({ session, isHydrated: hydrated });
  hooks.packet.mockReturnValue({ isError: false, data: undefined, ...packet });
  hooks.queue.mockReturnValue({ data: QUEUE });
  hooks.save.mockReturnValue(pending);
  hooks.h1.mockReturnValue(pending);
  hooks.h2.mockReturnValue(pending);
}
const page = (hypothesis: "H1" | "H2", packetId = "EP-1") =>
  render(<RaterPacketPage hypothesis={hypothesis} packetId={packetId} />);
const start = () => fireEvent.click(screen.getByRole("button", { name: "Start review" }));
const toggle = (name: string) => screen.getAllByRole("button", { name })[0];

beforeEach(() => vi.clearAllMocks());

it("says the workspace is restoring before the session is known", () => {
  arrange({ hydrated: false, session: null as never });
  page("H1");
  expect(screen.getByText("Restoring rater workspace…")).toBeTruthy();
});

it("asks for a rater sign-in when there is no session", () => {
  arrange({ session: null as never });
  page("H1");
  expect(screen.getByText("Sign in with your rater account to review this note.")).toBeTruthy();
});

it("says the note is not in the queue and links back to the lane's queue", () => {
  arrange({ packet: { isError: true } });
  page("H2");
  expect(screen.getByText("This revision note is not in your queue.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to your queue" }).getAttribute("href")).toBe("/research/rater/h2");
});

it("shows a loading state while the packet loads", () => {
  arrange({ packet: { data: undefined } });
  page("H1");
  expect(screen.getByRole("status", { name: "Loading revision note" })).toBeTruthy();
});

it("opens on the brief with the rater's place in the queue, then the review, then the brief again", () => {
  arrange();
  page("H1");
  expect(screen.getByText("1 done · 2 left")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "View packet brief" })).toBeNull();

  start();
  expect(screen.queryByRole("button", { name: "Start review" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "View packet brief" }));
  expect(screen.getByRole("button", { name: "Start review" })).toBeTruthy();
});

it("counts a packet as done once it holds a saved rating the queue has not shown yet", () => {
  arrange({ packet: { data: { ...H1, existing_rating: rating } } });
  page("H1");
  expect(screen.getByText("2 done · 1 left")).toBeTruthy();
});

it("shows the brief again when the rater opens another packet", () => {
  arrange();
  const { rerender } = page("H1");
  start();
  rerender(<RaterPacketPage hypothesis="H1" packetId="EP-2" />);
  expect(screen.getByRole("button", { name: "Start review" })).toBeTruthy();
});

it("names the packet's place in the drawer, which opens from the rail and closes on Escape", () => {
  arrange();
  page("H1");
  expect(toggle("Open revision-note details").getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(toggle("Open revision-note details"));
  expect(toggle("Close revision-note details").getAttribute("aria-expanded")).toBe("true");
  expect(screen.getAllByText("Revision note 2 of 3").length).toBeGreaterThan(0);
  expect(screen.getAllByText("H1-001").length).toBeGreaterThan(0);

  fireEvent.keyDown(window, { key: "Escape" });
  expect(toggle("Open revision-note details").getAttribute("aria-expanded")).toBe("false");
});

it("leaves the closed drawer out of the tab order", () => {
  arrange();
  page("H1");
  const insideInertDrawer = () =>
    screen.getAllByText("Revision note 2 of 3").some((element) => element.matches("[inert] *"));
  expect(insideInertDrawer()).toBe(true);
  fireEvent.click(toggle("Open revision-note details"));
  expect(insideInertDrawer()).toBe(false);
});

it("opens a candidate's full pack in a dialog from the H2 drawer and closes it", async () => {
  arrange({ packet: { data: H2 } });
  page("H2");
  start();
  fireEvent.click(toggle("Open revision-note details"));
  fireEvent.click(screen.getAllByText("Reference aids")[0]);

  const viewButtons = await screen.findAllByRole("button", { name: "View full Candidate A pack" });
  fireEvent.click(viewButtons[0]);
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Full Candidate A pack")).toBeTruthy();

  fireEvent.keyDown(dialog, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
