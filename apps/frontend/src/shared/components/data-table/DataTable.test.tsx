// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, describe, expect, it } from "vitest";

import { DataTable } from "./DataTable";

type Fruit = { id: string; name: string };
const COLUMNS: ColumnDef<Fruit>[] = [{ id: "name", header: "Name", cell: ({ row }) => row.original.name }];

function renderTable(view: Parameters<typeof DataTable<Fruit>>[0]["view"]) {
  render(<DataTable label="Fruit" columns={COLUMNS} view={view} getRowId={(fruit) => fruit.id} />);
  return screen.getByRole("table", { name: "Fruit" });
}

afterEach(cleanup);

describe("DataTable", () => {
  it("shows skeleton rows, hidden from assistive technology, while the rows load", () => {
    const table = renderTable({ state: "loading" });
    expect(within(table).getByRole("columnheader", { name: "Name" })).toBeTruthy();
    expect(table.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(within(table).getAllByRole("row")).toHaveLength(1);
  });

  it("says why there are no rows", () => {
    expect(within(renderTable({ state: "empty", message: "No fruit yet." })).getByText("No fruit yet.")).toBeTruthy();
  });

  it("shows the error in place of the rows", () => {
    const table = renderTable({ state: "error", message: "The fruit did not load." });
    expect(within(table).getByText("The fruit did not load.")).toBeTruthy();
    expect(table.querySelector('[data-slot="skeleton"]')).toBeNull();
  });
});
