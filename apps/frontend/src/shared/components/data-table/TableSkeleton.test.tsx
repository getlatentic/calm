// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { TableSkeleton } from "./TableSkeleton";

it("announces what is loading and draws a bar for each cell", () => {
  render(<TableSkeleton headers={["Condition", "Mean"]} label="Loading results" rows={3} />);

  expect(screen.getByRole("status", { name: "Loading results" })).toBeTruthy();
  expect(screen.getByRole("status", { name: "Loading results" }).innerHTML.split('data-slot="skeleton"')).toHaveLength(
    7,
  );
  expect(screen.getByText("Condition")).toBeTruthy();
});
