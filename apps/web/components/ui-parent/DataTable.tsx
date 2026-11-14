import { type ReactNode, useId } from "react";

export interface Column<Row> {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  align?: "left" | "right" | "center";
  /** Marks the column that names each row (rendered as a row header for screen readers). */
  rowHeader?: boolean;
}

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

/**
 * An accessible data table: a required caption, column headers with scope, optional row headers,
 * and a keyboard-focusable scroll region so wide tables can be scrolled without a mouse.
 * Shows `emptyMessage` instead of an empty grid.
 */
export function DataTable<Row>({
  caption,
  hideCaption = false,
  columns,
  rows,
  getRowKey,
  emptyMessage = "Nothing to show yet.",
}: {
  /** Required: names the table for everyone, and for screen readers' table navigation. */
  caption: string;
  hideCaption?: boolean;
  columns: Column<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string;
  emptyMessage?: string;
}) {
  const captionId = useId();

  if (rows.length === 0) {
    return (
      <div>
        <p id={captionId} className={hideCaption ? "sr-only" : "mb-2 text-ui-lg font-semibold"}>
          {caption}
        </p>
        <p className="rounded-card bg-page p-6 text-center text-fg-muted">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="overflow-x-auto rounded-card border-2 border-border bg-surface"
    >
      <table className="w-full border-collapse text-left text-ui-base">
        <caption
          id={captionId}
          className={hideCaption ? "sr-only" : "p-4 text-left text-ui-lg font-semibold"}
        >
          {caption}
        </caption>
        <thead className="bg-page">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={`px-4 py-3 text-ui-sm font-semibold text-fg ${ALIGN[column.align ?? "left"]}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="border-t-2 border-border">
              {columns.map((column) => {
                const className = `px-4 py-3 ${ALIGN[column.align ?? "left"]}`;
                return column.rowHeader ? (
                  <th key={column.id} scope="row" className={`${className} font-semibold`}>
                    {column.cell(row)}
                  </th>
                ) : (
                  <td key={column.id} className={className}>
                    {column.cell(row)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
