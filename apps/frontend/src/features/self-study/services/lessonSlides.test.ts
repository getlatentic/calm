import type { ReviewNoteSection } from "@calm/react";
import { expect, it } from "vitest";

import { firstSlideOf, lessonSlides } from "./lessonSlides";

const explain = (id: string) => ({ type: "explanation" as const, id, content: "Text." });
const practise = (id: string) => ({ type: "practice" as const, id, question: "Q?", answer: "A" });

const steps = [
  { step_id: "a", title: "Cubes", blocks: [explain("e1"), practise("p1"), explain("e2"), practise("p2")] },
  { step_id: "b", title: "Cones", blocks: [explain("e3")] },
  { step_id: "c", title: "Quiz", blocks: [practise("p3")] },
] satisfies ReviewNoteSection[];

it("puts each section's practice on its own slide after its teaching", () => {
  const slides = lessonSlides(steps);
  expect(slides.map((slide) => slide.key)).toEqual(["a:learn", "a:practice", "b:learn", "c:practice"]);
  expect(slides[0]!.section.blocks.map((block) => block.id)).toEqual(["e1", "e2"]);
  expect(slides[1]!.section.blocks.map((block) => block.id)).toEqual(["p1", "p2"]);
});

it("finds where a section starts", () => {
  const slides = lessonSlides(steps);
  expect(firstSlideOf(slides, 1)).toBe(2);
  expect(firstSlideOf(slides, 2)).toBe(3);
});
