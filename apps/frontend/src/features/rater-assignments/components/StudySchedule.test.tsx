// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import type { RatedSet } from "@/features/study-ratings/types";

import { NotInPart2, Part1Schedule, Part2Schedule } from "./StudySchedule";

const set = (overrides: Partial<RatedSet>): RatedSet => ({
  part: 1,
  rater: "rater-1",
  rater_name: "Study rater 1",
  packet: "pkt-1",
  delivery_order: 1,
  note_id: "AT-1",
  condition: "C0",
  draw: 1,
  other_note_id: null,
  learner_id: null,
  state: "complete",
  date_completed: "2026-11-01",
  ...overrides,
});
const shot = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>).container.innerHTML;

it("study schedule", () => {
  const part1 = [
    set({}),
    set({ rater: "rater-2", rater_name: "Study rater 2", packet: "pkt-2", state: "partial" }),
    set({ condition: "C1", draw: 2, packet: "pkt-3", state: "untouched" }),
  ];
  const part2 = [set({ part: 2, learner_id: "S1", condition: null, draw: null, other_note_id: "AT-2", packet: "p4" })];
  const slots = [
    {
      focal_case_id: "f1",
      student_id: "S1",
      student_full_name: "Ada",
      focal_case_type: "weak",
      raters: [],
      capacity: 2,
    },
    {
      focal_case_id: "f2",
      student_id: "S0",
      student_full_name: null,
      focal_case_type: "strong",
      raters: [],
      capacity: 2,
    },
  ];
  const out = [
    shot(<Part1Schedule base="/research/experiments/e1" sets={part1} />),
    shot(<Part2Schedule base="/research/experiments/e1" sets={part2} slots={slots} />),
    shot(<NotInPart2 compared={[]} />),
    shot(
      <NotInPart2
        compared={[
          { experiment_id: "e2", experiment_code: "EXP-2" },
          { experiment_id: "e3", experiment_code: "EXP-3" },
          { experiment_id: "e4", experiment_code: "EXP-4" },
        ]}
      />,
    ),
  ];
  expect(out).toMatchSnapshot();
});
