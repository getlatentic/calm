import type { ReviewNoteSection } from "@calm/react";

const PARAGRAPHS = [
  "A plane shape is flat. It has length and width but no thickness, so it can be drawn on a sheet of paper. Triangles, squares, rectangles, parallelograms, trapeziums and circles are all plane shapes.",
  "A triangle has three straight sides and three angles. When all three sides are equal, it is an equilateral triangle and each angle is 60 degrees. When two sides are equal, it is an isosceles triangle. When no sides are equal, it is a scalene triangle.",
  "A square has four equal sides and four right angles. A rectangle also has four right angles, but only its opposite sides are equal. A parallelogram has two pairs of parallel sides, and a trapezium has one pair.",
  "The perimeter of a shape is the distance all the way round it. To find it, add the lengths of the sides. A rectangle 7 cm long and 4 cm wide has a perimeter of 7 + 4 + 7 + 4 = 22 cm, which is the same as 2 × (7 + 4).",
  "A circle has no corners. Every point on its edge is the same distance from its centre. That distance is the radius, and twice the radius is the diameter. The distance round a circle is called its circumference.",
];

/** The passage read during the look-away test: plain text, long enough to keep reading for the whole test. */
export const PASSAGE = {
  title: "Plane shapes",
  paragraphs: PARAGRAPHS,
  step: {
    step_id: "look-away-passage",
    title: "Plane shapes",
    blocks: [{ type: "explanation", id: "look-away-text", content: PARAGRAPHS.join("\n\n") }],
  } satisfies ReviewNoteSection,
};
