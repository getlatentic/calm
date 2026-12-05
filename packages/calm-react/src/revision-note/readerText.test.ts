import { expect, it } from "vitest";

import { bandInsightFor, sectionProgressText } from "./readerText";

it("counts the section from one", () => {
  expect(sectionProgressText(0, 3)).toBe("Section 1 of 3");
});

it("renders the note on a band only when there is a renderer and a band", () => {
  const render = (band: string) => `about ${band}`;
  expect(bandInsightFor(render, "low")).toBe("about low");
  expect(bandInsightFor(render, "")).toBeUndefined();
  expect(bandInsightFor(render, null)).toBeUndefined();
  expect(bandInsightFor(undefined, "low")).toBeUndefined();
});
