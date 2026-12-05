import { describe, expect, it } from "vitest";

import type { ContentSummary } from "@/features/content/types";

import { materialsOf, typeLabeller } from "./materials";

const made = (over: Partial<ContentSummary>): ContentSummary =>
  ({
    id: "AT-1",
    type: "slide-deck",
    level: "class",
    plan_version_id: "LPV-1",
    student_id: null,
    version: 1,
    approved_version: null,
    review_status: "pending",
    review_reason: null,
    created_at: null,
    read_only: false,
    provenance: {},
    ...over,
  });

const label = (type: string) => (type === "slide-deck" ? "Slide deck" : type);

describe("materialsOf", () => {
  it("reads the approved version from the record, or from an approved item with no draft", () => {
    const found = materialsOf(
      [
        made({ id: "A", version: 3, approved_version: 1 }),
        made({ id: "B", version: 2, review_status: "approved" }),
        made({ id: "C", version: 1 }),
      ],
      label,
    );
    expect(found.map((m) => [m.contentId, m.approvedVersion, m.newestVersion])).toEqual([
      ["A", 1, 3],
      ["B", 2, 2],
      ["C", null, 1],
    ]);
    expect(found[0].label).toBe("Slide deck");
  });

  it("leaves out a learner's copy and a closed lesson's material", () => {
    const found = materialsOf(
      [made({ id: "A", student_id: "STU-1" }), made({ id: "B", read_only: true }), made({ id: "C" })],
      label,
    );
    expect(found.map((m) => m.contentId)).toEqual(["C"]);
  });
});

describe("typeLabeller", () => {
  it("names a type by its label, and by itself while the types are unknown", () => {
    const nameOf = typeLabeller([{ type: "slide-deck", label: "Slide deck" }]);
    expect(nameOf("slide-deck")).toBe("Slide deck");
    expect(nameOf("quiz")).toBe("quiz");
    expect(typeLabeller(undefined)("quiz")).toBe("quiz");
  });
});
