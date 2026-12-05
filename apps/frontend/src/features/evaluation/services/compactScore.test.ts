import { describe, expect, it } from "vitest";

import { optionLabelText, scaleEnds, scoreChoices, selectedLabel } from "./compactScore";

const options = [
  { value: 0, label: "0 N/A" },
  { value: 1, label: "1 Poor" },
  { value: 2, label: "2 Excellent" },
];

describe("compactScore", () => {
  it("drops the leading number from an option label", () => {
    expect(optionLabelText("1 Poor")).toBe("Poor");
    expect(optionLabelText(" Single ")).toBe("Single");
  });

  it("names the selected option, or asks for a choice", () => {
    expect(selectedLabel(options, 1)).toBe("1 Poor");
    expect(selectedLabel(options, "2")).toBe("2 Excellent");
    expect(selectedLabel(options, undefined)).toBe("Select");
  });

  it("marks only the matching option as selected", () => {
    const choices = scoreChoices(options, 1);
    expect(choices.map((c) => c.isSelected)).toEqual([false, true, false]);
    expect(choices.map((c) => c.variant)).toEqual(["outline", "default", "outline"]);
  });

  it("starts the scale at the first option that is not N/A", () => {
    expect(scaleEnds(options)).toEqual({ start: "Poor", end: "Excellent" });
    expect(scaleEnds([])).toBeNull();
  });
});
