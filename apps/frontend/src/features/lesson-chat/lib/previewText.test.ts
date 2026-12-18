import { expect, it } from "vitest";

import { readableMath } from "./previewText";

it("drops the maths delimiters and keeps what is inside", () => {
  expect(readableMath("List multiples: \\(8, 16, 24, \\) and \\(14, 28\\). Done")).toBe(
    "List multiples: 8, 16, 24, and 14, 28. Done",
  );
});

it("turns common commands into symbols and fractions into a slash", () => {
  expect(readableMath("$3 \\times \\frac{1}{2} \\text{ cm}$")).toBe("3 × 1/2 cm");
});

it("leaves plain text alone and drops a delimiter cut off at the end", () => {
  expect(readableMath("Find the LCM of 7 and 15.")).toBe("Find the LCM of 7 and 15.");
  expect(readableMath("The smallest \\(common")).toBe("The smallest common");
});
