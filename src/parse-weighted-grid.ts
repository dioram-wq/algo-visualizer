import type { GridCell, GridPoint } from "./algorithms/grid-bfs.ts";

export interface ParsedWeightedGrid {
  readonly grid: GridCell[][];
  readonly weights: number[][];
  readonly start: GridPoint;
  readonly goal: GridPoint;
}

/**
 * A small grid whose lowest-cost path steps around the heavy cell.
 * The fewest hops run through the 9. Dijkstra takes the longer way
 * along the bottom row, which costs less.
 */
export const DEFAULT_WEIGHTED_GRID = ["S 9 G", "1 1 1"].join("\n");

/**
 * Parse a small weighted grid.
 * Each line is one row. Tokens are separated by spaces, tabs, or commas.
 * A positive integer is an open cell of that weight. "." is weight 1.
 * "#" is a wall. "S" is the start and "G" is the goal, each of weight 1.
 * "S:4" or "G:4" sets that cell's weight. "@" is a cell that is both the
 * start and the goal, and "@:4" sets its weight.
 * The picture must be rectangular and name exactly one start and one goal.
 * Weights are positive integers. A wall's stored weight is 1, and the
 * search never enters it.
 */
export function parseWeightedGrid(text: string): ParsedWeightedGrid {
  const trimmed = text.trim();
  if (trimmed === "") {
    throw new Error(
      'Enter a weighted grid. A positive integer is a cell weight, "." is weight 1, "#" is a wall, "S" is the start, and "G" is the goal.',
    );
  }

  const lines = trimmed.split(/\r?\n/).map((line) => line.trim());
  const grid: GridCell[][] = [];
  const weights: number[][] = [];
  let start: GridPoint | null = null;
  let goal: GridPoint | null = null;
  let width = -1;

  for (let row = 0; row < lines.length; row += 1) {
    const line = lines[row];
    if (line === undefined) throw new Error("The grid is missing a row.");
    const tokens = line.split(/[\s,]+/).filter((token) => token.length > 0);
    if (tokens.length === 0) throw new Error("The grid has a blank row.");
    if (width === -1) width = tokens.length;
    if (tokens.length !== width) throw new Error("The grid is not rectangular.");

    const cells: GridCell[] = [];
    const rowWeights: number[] = [];
    for (let column = 0; column < tokens.length; column += 1) {
      const token = tokens[column];
      if (token === undefined) throw new Error("The grid is missing a cell.");
      const kind = readToken(token, row, column);
      if (kind.start) {
        if (start !== null) throw new Error("The grid has more than one start.");
        start = { row, column };
      }
      if (kind.goal) {
        if (goal !== null) throw new Error("The grid has more than one goal.");
        goal = { row, column };
      }
      cells.push(kind.cell);
      rowWeights.push(kind.weight);
    }
    grid.push(cells);
    weights.push(rowWeights);
  }

  if (start === null) {
    throw new Error('The grid is missing a start. Mark it with "S".');
  }
  if (goal === null) {
    throw new Error('The grid is missing a goal. Mark it with "G".');
  }
  return { grid, weights, start, goal };
}

function readToken(
  token: string,
  row: number,
  column: number,
): { cell: GridCell; weight: number; start: boolean; goal: boolean } {
  if (token === "#") return { cell: "wall", weight: 1, start: false, goal: false };
  if (token === ".") return { cell: "open", weight: 1, start: false, goal: false };

  const plain = readPositiveInteger(token);
  if (plain !== null) return { cell: "open", weight: plain, start: false, goal: false };

  const marked = /^(s|g|@)(?::(.*))?$/i.exec(token);
  if (marked) {
    const weightText = marked[2];
    const weight = weightText === undefined ? 1 : readPositiveInteger(weightText);
    if (weight === null) {
      throw new Error(`"${token}" at row ${row}, column ${column} is not a positive integer weight.`);
    }
    const kind = marked[1]?.toLowerCase();
    return {
      cell: "open",
      weight,
      start: kind === "s" || kind === "@",
      goal: kind === "g" || kind === "@",
    };
  }

  if (looksNumeric(token)) {
    throw new Error(`"${token}" at row ${row}, column ${column} is not a positive integer weight.`);
  }
  throw new Error(
    `"${token}" at row ${row}, column ${column} is not a weighted cell. Use a positive integer, ".", "#", "S", "G", or "@".`,
  );
}

/** A positive integer with no sign and no leading zero, small enough to stay exact. */
function readPositiveInteger(token: string): number | null {
  if (!/^[1-9]\d*$/.test(token)) return null;
  const value = Number(token);
  if (!Number.isSafeInteger(value)) return null;
  return value;
}

function looksNumeric(token: string): boolean {
  return /^[+-]?\d/.test(token) || /^\d*\.\d/.test(token);
}
