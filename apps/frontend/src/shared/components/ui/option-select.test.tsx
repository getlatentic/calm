// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { pickOption } from "@/shared/testing/pickOption";

import { Picker } from "./Picker";

afterEach(cleanup);

const OPTIONS = [
  { value: "c0", label: "Plain prompt" },
  { value: "c3", label: "Full framework" },
];

it("shows the chosen option and picks another by its label", async () => {
  const onChange = vi.fn();
  render(<Picker label="Condition" options={OPTIONS} value="c0" onChange={onChange} />);

  const trigger = screen.getByRole("combobox", { name: "Condition" });
  expect(trigger.textContent).toContain("Plain prompt");

  await pickOption(trigger, "Full framework");

  expect(onChange).toHaveBeenCalledWith("c3");
});
