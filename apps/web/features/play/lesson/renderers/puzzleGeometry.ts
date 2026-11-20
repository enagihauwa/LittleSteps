/**
 * How a picture is cut into puzzle pieces (pure, so it can be tested exactly). A picture is a
 * square of `size` pixels cut into a grid; piece `i` is the cell at row `floor(i / cols)` and
 * column `i % cols`, and shows that part of the picture.
 */
export type PieceCount = 2 | 4 | 6 | 9;

export const PIECE_COUNTS: readonly PieceCount[] = [2, 4, 6, 9];

export const isPieceCount = (n: unknown): n is PieceCount => PIECE_COUNTS.includes(n as PieceCount);

/** Big pieces for small hands: 2 are side by side, 4 are 2 by 2, 6 are 3 by 2, 9 are 3 by 3. */
export function gridFor(pieces: PieceCount): { cols: number; rows: number } {
  switch (pieces) {
    case 2:
      return { cols: 2, rows: 1 };
    case 4:
      return { cols: 2, rows: 2 };
    case 6:
      return { cols: 3, rows: 2 };
    case 9:
      return { cols: 3, rows: 3 };
  }
}

export interface PieceBox {
  /** Size of the piece itself. */
  width: number;
  height: number;
  /** Where the whole picture sits inside the piece, so only this cell shows. */
  offsetX: number;
  offsetY: number;
  row: number;
  col: number;
}

export function pieceBox(index: number, pieces: PieceCount, size: number): PieceBox {
  const { cols, rows } = gridFor(pieces);
  const row = Math.floor(index / cols);
  const col = index % cols;
  const width = size / cols;
  const height = size / rows;
  return { width, height, offsetX: -col * width, offsetY: -row * height, row, col };
}

/** What to call a place in the picture, for people who cannot see it: "top left", "bottom middle". */
export function positionName(index: number, pieces: PieceCount): string {
  const { cols, rows } = gridFor(pieces);
  const row = Math.floor(index / cols);
  const col = index % cols;
  const rowName =
    rows === 1 ? "" : rows === 2 ? ["top", "bottom"][row] : ["top", "middle", "bottom"][row];
  const colName = cols === 2 ? ["left", "right"][col] : ["left", "middle", "right"][col];
  return [rowName, colName].filter(Boolean).join(" ");
}
