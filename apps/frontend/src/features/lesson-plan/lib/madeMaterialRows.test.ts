import { describe, expect, it } from "vitest";

import { classMaterialRowsOf, madeMaterialRowsOf } from "./madeMaterialRows";

describe("madeMaterialRowsOf", () => {
  const labels = new Map([["quiz", "Quiz"]]);

  it("names each material and says where its review stands", () => {
    const rows = madeMaterialRowsOf(
      [{ id: "1", type: "quiz", review_status: "pending" }],
      labels,
    );
    expect(rows).toEqual([{ id: "1", name: "Quiz", standing: "Waiting for your review" }]);
  });

  it("falls back to the raw type when it has no label", () => {
    const [row] = madeMaterialRowsOf(
      [{ id: "2", type: "worksheet", review_status: "approved" }],
      labels,
    );
    expect(row.name).toBe("worksheet");
  });
});

describe("classMaterialRowsOf", () => {
  const types = [{ type: "quiz", label: "Quiz" }];

  it("lists the class-level materials only, named by their labels", () => {
    const rows = classMaterialRowsOf(
      [
        { id: "1", type: "quiz", level: "class", review_status: "approved" },
        { id: "2", type: "quiz", level: "student", review_status: "pending" },
      ],
      types,
    );
    expect(rows).toEqual([{ id: "1", name: "Quiz", standing: "Approved" }]);
  });

  it("lists nothing when no material was made at class level", () => {
    expect(classMaterialRowsOf([], types)).toEqual([]);
  });
});
