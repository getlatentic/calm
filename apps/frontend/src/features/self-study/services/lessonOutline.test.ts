import type { ReviewNoteSection } from "@calm/react";

import { expect, it } from "vitest";

import { lessonOutline } from "./lessonOutline";

it("numbers sections and names an untitled one by its number", () => {
  const steps = [
    { step_id: "a", title: "Cells", blocks: [] },
    { step_id: "b", title: null, blocks: [] },
  ] as unknown as ReviewNoteSection[];
  expect(lessonOutline(steps)).toEqual([
    { id: "a", number: 1, title: "Cells", preview: null },
    { id: "b", number: 2, title: "Section 2", preview: null },
  ]);
});
