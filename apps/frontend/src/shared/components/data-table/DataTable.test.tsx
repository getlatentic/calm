import type { ColumnDef } from "@tanstack/react-table";

// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DataTable } from "./DataTable";

type Fruit = { id: string; name: string };
const COLUMNS: ColumnDef<Fruit>[] = [
  {
    id: "name",
    header: "Name",
    meta: { className: "text-right", cellClassName: "font-mono" },
    cell: ({ row }) => row.original.name,
  },
];

function drawTable(view: Parameters<typeof DataTable<Fruit>>[0]["view"], highlightRowId?: string) {
  render(
    <DataTable
      columns={COLUMNS}
      getRowId={(fruit) => fruit.id}
      highlightRowId={highlightRowId}
      label="Fruit"
      view={view}
    />,
  );
  return screen.getByRole("table", { name: "Fruit" });
}

const skeletonCount = (table: HTMLElement) => table.innerHTML.split('data-slot="skeleton"').length - 1;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DataTable", () => {
  it("shows skeleton rows, hidden from assistive technology, while the rows load", () => {
    const table = drawTable({ state: "loading" });
    expect(within(table).getByRole("columnheader", { name: "Name" })).toBeTruthy();
    expect(skeletonCount(table)).toBeGreaterThan(0);
    expect(within(table).getAllByRole("row")).toHaveLength(1);
  });

  it("says why there are no rows", () => {
    expect(within(drawTable({ state: "empty", message: "No fruit yet." })).getByText("No fruit yet.")).toBeTruthy();
  });

  it("shows the error in place of the rows", () => {
    const table = drawTable({ state: "error", message: "The fruit did not load." });
    expect(within(table).getByText("The fruit did not load.")).toBeTruthy();
    expect(skeletonCount(table)).toBe(0);
  });

  it("renders the rows in view and flashes the one just created", () => {
    // Jsdom lays nothing out; the virtualizer needs a scroll box with a height to fill.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
    const rows = [
      { id: "a", name: "Apple" },
      { id: "b", name: "Banana" },
    ];
    const table = drawTable({ state: "rows", rows }, "b");
    expect(within(table).getByText("Apple")).toBeTruthy();
    expect(within(table).getByRole("row", { name: "Banana" }).className).toContain("animate-highlight");
    expect(within(table).getByRole("row", { name: "Apple" }).className).not.toContain("animate-highlight");
  });

  it("aligns a column's header and cells alike but styles the text of its cells only", () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
    const table = drawTable({ state: "rows", rows: [{ id: "a", name: "Apple" }] });
    const header = within(table).getByRole("columnheader", { name: "Name" });
    const cell = within(table).getByText("Apple");
    expect(header.className).toContain("text-right");
    expect(header.className).not.toContain("font-mono");
    expect(cell.className).toContain("text-right");
    expect(cell.className).toContain("font-mono");
  });
});
