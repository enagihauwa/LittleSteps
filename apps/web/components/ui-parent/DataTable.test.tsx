import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { type Column, DataTable } from "./DataTable";

interface Row {
  id: string;
  lesson: string;
  stars: number;
}

const ROWS: Row[] = [
  { id: "a", lesson: "Letters A to C", stars: 3 },
  { id: "b", lesson: "Numbers 1 to 5", stars: 2 },
];

const COLUMNS: Column<Row>[] = [
  { id: "lesson", header: "Lesson", cell: (r) => r.lesson, rowHeader: true },
  { id: "stars", header: "Stars", cell: (r) => `${r.stars} of 3`, align: "right" },
];

const renderTable = (props: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) =>
  render(
    <DataTable
      caption="Lessons played"
      columns={COLUMNS}
      rows={ROWS}
      getRowKey={(r) => r.id}
      {...props}
    />,
  );

describe("DataTable", () => {
  it("is a table named by its caption", () => {
    renderTable();
    expect(screen.getByRole("table", { name: "Lessons played" })).toBeInTheDocument();
    expect(screen.getByText("Lessons played").tagName).toBe("CAPTION");
  });

  it("has column headers with scope=col", () => {
    renderTable();
    const headers = screen.getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["Lesson", "Stars"]);
    for (const header of headers) expect(header).toHaveAttribute("scope", "col");
  });

  it("renders every row and cell", () => {
    renderTable();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(3); // header + 2 data rows
    expect(within(rows[1] as HTMLElement).getByText("3 of 3")).toBeInTheDocument();
    expect(within(rows[2] as HTMLElement).getByText("Numbers 1 to 5")).toBeInTheDocument();
  });

  it("marks the naming column as a row header (scope=row) so cells are read with their row", () => {
    renderTable();
    const rowHeaders = screen.getAllByRole("rowheader");
    expect(rowHeaders.map((h) => h.textContent)).toEqual(["Letters A to C", "Numbers 1 to 5"]);
    for (const header of rowHeaders) expect(header).toHaveAttribute("scope", "row");
  });

  it("wraps wide tables in a keyboard-focusable, labelled scroll region", () => {
    renderTable();
    const region = screen.getByRole("region", { name: "Lessons played" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.className).toContain("overflow-x-auto");
  });

  it("can visually hide the caption while keeping it as the table's name", () => {
    renderTable({ hideCaption: true });
    expect(screen.getByRole("table", { name: "Lessons played" })).toBeInTheDocument();
    expect(screen.getByText("Lessons played").className).toContain("sr-only");
  });

  it("aligns numeric columns to the right", () => {
    renderTable();
    expect(screen.getByRole("columnheader", { name: "Stars" }).className).toContain("text-right");
  });

  describe("when there are no rows", () => {
    it("shows the message instead of an empty grid, keeping the caption", () => {
      renderTable({ rows: [], emptyMessage: "No lessons played yet." });
      expect(screen.queryByRole("table")).not.toBeInTheDocument();
      expect(screen.getByText("Lessons played")).toBeInTheDocument();
      expect(screen.getByText("No lessons played yet.")).toBeInTheDocument();
    });

    it("has a sensible default message", () => {
      renderTable({ rows: [] });
      expect(screen.getByText("Nothing to show yet.")).toBeInTheDocument();
    });
  });

  it("uses the row key so rows keep their identity when data changes", () => {
    const { rerender } = renderTable();
    rerender(
      <DataTable
        caption="Lessons played"
        columns={COLUMNS}
        rows={[...ROWS].reverse()}
        getRowKey={(r) => r.id}
      />,
    );
    expect(screen.getAllByRole("rowheader").map((h) => h.textContent)).toEqual([
      "Numbers 1 to 5",
      "Letters A to C",
    ]);
  });
});
