// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { TableSkeleton } from "./TableSkeleton";

afterEach(cleanup);

it("announces what is loading and draws a bar for each cell", () => {
  render(<TableSkeleton label="Loading results" headers={["Condition", "Mean"]} rows={3} />);

  expect(screen.getByRole("status", { name: "Loading results" })).toBeTruthy();
  expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(6);
  expect(screen.getByText("Condition")).toBeTruthy();
});
