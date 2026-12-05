import { expect, it } from "vitest";

import { pdfExportLabel } from "./exportLabel";

it("names the button for what it does, and says so while busy", () => {
  expect(pdfExportLabel(false)).toBe("PDF");
  expect(pdfExportLabel(true)).toBe("Exporting…");
});
