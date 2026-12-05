import { expect, it } from "vitest";

import { sectionPreview } from "./sectionPreview";

const section = (content: string) => ({
  step_id: "s1",
  title: "Brackets",
  blocks: [{ type: "explanation" as const, id: "e1", content }],
});

it("takes the first plain sentence of the explanation", () => {
  expect(
    sectionPreview(
      section("### Order\nWhen you simplify an expression, you **must** follow the order. Then check it."),
    ),
  ).toBe("When you simplify an expression, you must follow the order.");
});

it("skips a sentence with maths in it", () => {
  expect(sectionPreview(section("Here $18 - 6 \\times 2$ shows it. Brackets always come first in the order."))).toBe(
    "Brackets always come first in the order.",
  );
});

it("has no preview for a section that opens with an example", () => {
  expect(
    sectionPreview({
      step_id: "s1",
      title: "Example",
      blocks: [{ type: "worked_example", id: "w1", problem: "Compare 2/3 and 3/4.", steps: [], final_answer: "3/4" }],
    }),
  ).toBeNull();
});
