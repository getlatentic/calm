import { expect, it } from "vitest";

import { tableView } from "./tableView";

it("shows one of loading, error, empty or rows", () => {
  const messages = { empty: "No jobs." };
  expect(tableView({ isLoading: true, isError: false, rows: undefined }, messages)).toEqual({ state: "loading" });
  expect(tableView({ isLoading: false, isError: true, rows: undefined }, messages).state).toBe("error");
  expect(tableView({ isLoading: false, isError: false, rows: [] }, messages)).toEqual({
    state: "empty",
    message: "No jobs.",
  });
  expect(tableView({ isLoading: false, isError: false, rows: [1, 2] }, messages)).toEqual({
    state: "rows",
    rows: [1, 2],
  });
});

it("keeps the rows on screen when a later refresh fails", () => {
  const messages = { empty: "No jobs." };
  expect(tableView({ isLoading: false, isError: true, rows: [1, 2] }, messages)).toEqual({
    state: "rows",
    rows: [1, 2],
  });
});
