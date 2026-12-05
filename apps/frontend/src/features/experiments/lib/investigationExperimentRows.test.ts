import { describe, expect, it } from "vitest";

import type { StudyRatingsTally } from "@/features/study-ratings/types";

import type { InvestigationExperimentRow } from "./experiments";

import { investigationTable } from "./investigationExperimentRows";

const row = (over: Partial<InvestigationExperimentRow>) => ({
  experiment_id: "e",
  experiment_code: "X",
  status: "succeeded",
  ...over,
});

describe("investigationTable", () => {
  it("orders by code and falls back to the code for the title", () => {
    const table = investigationTable(
      [
        row({ experiment_id: "2", experiment_code: "B" }),
        row({ experiment_id: "1", experiment_code: "A", lesson_title: "Fractions" }),
      ],
      [],
    );
    expect(table.rows.map((r) => r.title)).toEqual(["Fractions", "B"]);
  });

  it("leaves out columns every row shares", () => {
    const table = investigationTable([row({ school_name: "S" }), row({ school_name: "S" })], []);
    expect(table).toMatchObject({ showPlace: false, showStatus: false, showRatings: false });
  });

  it("shows place when it varies, status when a run did not succeed, ratings with tallies", () => {
    const tallies = [{ plan_version_id: "p", scores: 2, judgements: 3, raters: 4 }] as StudyRatingsTally[];
    const table = investigationTable(
      [row({ school_name: "S", plan_version_id: "p" }), row({ school_name: "T", status: "failed" })],
      tallies,
    );
    expect(table).toMatchObject({ showPlace: true, showStatus: true, showRatings: true });
    expect(table.rows[0]).toMatchObject({ scores: 2, judgements: 3, raters: 4 });
    expect(table.rows[1]).toMatchObject({ scores: 0, judgements: 0, raters: 0 });
  });
});
