// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { MinorAgentLine } from "./ChatLines";

function renderLine() {
  return render(
    <ul>
      <MinorAgentLine summary="I've updated the note:">
        <p>Fixed the intro.</p>
      </MinorAgentLine>
    </ul>,
  );
}

it("shows one line, with the rest closed", () => {
  renderLine();

  const trigger = screen.getByRole("button", { name: "I've updated the note:" });

  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

it("opens to the full message when the line is pressed", () => {
  renderLine();

  fireEvent.click(screen.getByRole("button", { name: "I've updated the note:" }));

  expect(screen.getByRole("button", { name: "I've updated the note:" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByText("Fixed the intro.")).toBeTruthy();
});
