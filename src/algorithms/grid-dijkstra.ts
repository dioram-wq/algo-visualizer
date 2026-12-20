import { codeLine, type CodeListing, type CodeStep } from "../code-panel.ts";
import type { GridCell, GridPoint } from "./grid-bfs.ts";

export type { GridCell, GridPoint };

export type GridDijkstraAction = "insert" | "settle" | "relax" | "found" | "no-path";

/**
 * Short Dijkstra pseudocode for a weighted grid.
 * The search inserts the start at distance 0, then settles the closest cell
 * in the frontier. Settling the goal returns a lowest-cost path. Otherwise
 * each open neighbor is relaxed when the path through the settled cell is
 * strictly cheaper, looking up, then right, then down, then left. An empty
 * frontier means there is no path. Inserting the start, settling a cell,
 * settling the goal, relaxing a neighbor, and running out of frontier are
 * different lines. The procedure headers sit between those lines.
 */
export const GRID_DIJKSTRA_CODE: CodeListing = {
  lines: Object.freeze([
    "Dijkstra(start, goal)",
    "    insert the start at distance 0",
    "    while the frontier is not empty",
    "        settle the closest cell",
    "        if the cell is the goal then return the lowest-cost path",
    "        for each open neighbor",
    "            if the path through this cell is cheaper",
    "                relax that neighbor",
    "    there is no path",
  ]),
};

const GRID_DIJKSTRA_LINE = {
  insert: 1,
  settle: 3,
  found: 4,
  relax: 7,
  "no-path": 8,
} as const satisfies Record<GridDijkstraAction, number>;

/** One reached cell, with the cheapest path known so far. */
export interface GridDijkstraEntry {
  readonly cell: GridPoint;
  /** Best distance from the start so far. The start's distance is 0. */
  readonly distance: number;
  /** Previous cell on that path. Null for the start. */
  readonly parent: GridPoint | null;
}

export interface GridDijkstraStep extends CodeStep {
  /** Grid as given, row by column. The same frozen grid on every step. */
  readonly grid: readonly (readonly GridCell[])[];
  /** Weight of each cell, row by column. The same frozen grid on every step. */
  readonly weights: readonly (readonly number[])[];
  readonly start: GridPoint;
  readonly goal: GridPoint;
  readonly action: GridDijkstraAction;
  /** Cell inserted, settled, or relaxed. Null when there is no path. */
  readonly cell: GridPoint | null;
  /** Distance of `cell` after this step. Null when there is no path. */
  readonly distance: number | null;
  /**
   * Frontier after this step, closest first. Equal distances keep the cell
   * that was reached earlier. A settled cell is not on the frontier.
   */
  readonly frontier: readonly GridDijkstraEntry[];
  /** Cells settled so far, in that order. */
  readonly settled: readonly GridPoint[];
  /**
   * Every reached cell, in the order it was first reached. Each entry has
   * the best distance and parent so far. The start is first.
   */
  readonly reached: readonly GridDijkstraEntry[];
  /**
   * Lowest-cost path from the start to the goal, inclusive, on the found step.
   * Empty on every other step.
   */
  readonly path: readonly GridPoint[];
  /** 0-based index into `GRID_DIJKSTRA_CODE.lines`. */
  readonly line: number;
  readonly message: string;
}

/** Up, right, down, left. The first open neighbor in this order is relaxed first. */
const DIRECTIONS = [
  { row: -1, column: 0 },
  { row: 0, column: 1 },
  { row: 1, column: 0 },
  { row: 0, column: -1 },
] as const;

const NO_CELLS: readonly GridPoint[] = Object.freeze([]);

const NO_ENTRIES: readonly GridDijkstraEntry[] = Object.freeze([]);

interface Reach {
  readonly cell: GridPoint;
  distance: number;
  parent: GridPoint | null;
  /** First-reached order. Equal distances settle the smaller order first. */
  readonly order: number;
}

/**
 * Record Dijkstra's shortest path from a start cell to a goal cell on a
 * small weighted grid. Open cells can be entered. Walls cannot. From each
 * settled cell the search looks up, then right, then down, then left.
 *
 * The caller's grid, weights, and cells are copied, and each snapshot is
 * frozen, so later edits do not rewrite old steps. The start and the goal
 * must be open cells on the grid. Every weight must be a positive finite
 * number. When weights are omitted, every cell weighs 1.
 *
 * Stepping onto a cell costs that cell's weight. The start is inserted at
 * distance 0, because the search is already there, so its weight is not
 * added. A neighbor's candidate distance is the settled cell's distance
 * plus the neighbor's weight. The neighbor is relaxed when that candidate
 * is strictly cheaper than its best distance so far. An equal distance
 * keeps the earlier parent.
 *
 * The frontier is a priority queue of reached cells that are not settled
 * yet. The closest cell is settled first. When two cells share a distance,
 * the one reached earlier is settled first. Settling the goal ends the
 * search and reconstructs a lowest-cost path. If the frontier empties
 * before the goal is settled, there is no path. With every open cell
 * weighing 1, that path is the same shortest hop path breadth-first search
 * returns.
 */
export function gridDijkstraSteps(
  grid: readonly (readonly GridCell[])[],
  start: GridPoint,
  goal: GridPoint,
  weights?: readonly (readonly number[])[],
): GridDijkstraStep[] {
  const field = copyGrid(grid);
  const columns = widthOf(field);
  const weightGrid = copyWeights(weights, field.length, columns);
  const startCell = placePoint(start, "start", field, columns);
  let goalCell = placePoint(goal, "goal", field, columns);
  if (samePoint(startCell, goalCell)) goalCell = startCell;

  const steps: GridDijkstraStep[] = [];
  const points = new Map<string, GridPoint>();
  points.set(key(startCell), startCell);
  points.set(key(goalCell), goalCell);
  const reached: Reach[] = [];
  const byCell = new Map<string, Reach>();
  const frontier: Reach[] = [];
  const settled: GridPoint[] = [];
  const settledKeys = new Set<string>();
  let settledSnapshot: readonly GridPoint[] = NO_CELLS;
  let reachedSnapshot: readonly GridDijkstraEntry[] = NO_ENTRIES;

  const startReach: Reach = { cell: startCell, distance: 0, parent: null, order: 0 };
  reached.push(startReach);
  byCell.set(key(startCell), startReach);
  frontier.push(startReach);
  rememberReached();
  steps.push(makeStep("insert", startCell, 0, NO_CELLS));

  while (frontier.length > 0) {
    const node = takeClosest();
    if (samePoint(node.cell, goalCell)) {
      steps.push(makeStep("found", node.cell, node.distance, reconstruct(node, byCell)));
      return steps;
    }
    steps.push(makeStep("settle", node.cell, node.distance, NO_CELLS));
    expand(node);
  }

  steps.push(makeStep("no-path", null, null, NO_CELLS));
  return steps;

  function rememberReached(): void {
    reachedSnapshot = snapshotEntries(reached);
  }

  function makeStep(
    action: GridDijkstraAction,
    cell: GridPoint | null,
    distance: number | null,
    path: readonly GridPoint[],
  ): GridDijkstraStep {
    return step(
      field,
      weightGrid,
      startCell,
      goalCell,
      action,
      cell,
      distance,
      snapshotEntries(frontier),
      settledSnapshot,
      reachedSnapshot,
      path,
    );
  }

  function takeClosest(): Reach {
    const node = frontier.shift();
    if (node === undefined) throw new Error("The frontier was empty.");
    if (settledKeys.has(key(node.cell))) throw new Error("A settled cell was still on the frontier.");
    settled.push(node.cell);
    settledKeys.add(key(node.cell));
    settledSnapshot = Object.freeze(settled.slice());
    return node;
  }

  function expand(from: Reach): void {
    for (const direction of DIRECTIONS) {
      const row = from.cell.row + direction.row;
      const column = from.cell.column + direction.column;
      if (!inside(field, columns, row, column)) continue;
      if (cellAt(field, row, column) !== "open") continue;
      const neighbor = pointAt(row, column);
      if (settledKeys.has(key(neighbor))) continue;
      const nextDistance = from.distance + weightAt(weightGrid, row, column);
      if (!Number.isFinite(nextDistance)) {
        throw new RangeError("gridDijkstraSteps cannot represent this distance.");
      }
      const existing = byCell.get(key(neighbor));
      if (existing === undefined) {
        const created: Reach = {
          cell: neighbor,
          distance: nextDistance,
          parent: from.cell,
          order: reached.length,
        };
        reached.push(created);
        byCell.set(key(neighbor), created);
        frontier.push(created);
        frontier.sort(closer);
        rememberReached();
        steps.push(makeStep("relax", neighbor, nextDistance, NO_CELLS));
        continue;
      }
      if (!frontier.includes(existing)) throw new Error("A reached cell is missing from the frontier.");
      if (nextDistance < existing.distance) {
        existing.distance = nextDistance;
        existing.parent = from.cell;
        frontier.sort(closer);
        rememberReached();
        steps.push(makeStep("relax", neighbor, nextDistance, NO_CELLS));
      }
    }
  }

  function pointAt(row: number, column: number): GridPoint {
    if (row === startCell.row && column === startCell.column) return startCell;
    if (row === goalCell.row && column === goalCell.column) return goalCell;
    const id = keyOf(row, column);
    const existing = points.get(id);
    if (existing !== undefined) return existing;
    const created = Object.freeze({ row, column });
    points.set(id, created);
    return created;
  }

  function closer(left: Reach, right: Reach): number {
    if (left.distance < right.distance) return -1;
    if (left.distance > right.distance) return 1;
    return left.order - right.order;
  }
}

function copyGrid(grid: readonly (readonly GridCell[])[]): readonly (readonly GridCell[])[] {
  if (!Array.isArray(grid) || grid.length === 0) {
    throw new RangeError("gridDijkstraSteps expects a rectangular grid.");
  }
  const first = grid[0];
  if (!Array.isArray(first) || first.length === 0) {
    throw new RangeError("gridDijkstraSteps expects a rectangular grid.");
  }
  const width = first.length;
  const rows = grid.map((row) => {
    if (!Array.isArray(row) || row.length !== width) {
      throw new RangeError("gridDijkstraSteps expects a rectangular grid.");
    }
    return Object.freeze(
      row.map((cell) => {
        if (cell !== "open" && cell !== "wall") {
          throw new RangeError("gridDijkstraSteps expects open or wall cells.");
        }
        return cell;
      }),
    );
  });
  return Object.freeze(rows);
}

function copyWeights(
  weights: readonly (readonly number[])[] | undefined,
  rows: number,
  columns: number,
): readonly (readonly number[])[] {
  if (weights === undefined) {
    const blank: number[][] = [];
    for (let row = 0; row < rows; row += 1) {
      const line: number[] = [];
      for (let column = 0; column < columns; column += 1) line.push(1);
      blank.push(line);
    }
    return freezeWeights(blank);
  }
  if (!Array.isArray(weights) || weights.length !== rows) {
    throw new RangeError("gridDijkstraSteps expects a rectangular weight grid of the same shape.");
  }
  const copied = weights.map((row) => {
    if (!Array.isArray(row) || row.length !== columns) {
      throw new RangeError("gridDijkstraSteps expects a rectangular weight grid of the same shape.");
    }
    return row.map((weight) => readWeight(weight));
  });
  return freezeWeights(copied);
}

function freezeWeights(rows: readonly (readonly number[])[]): readonly (readonly number[])[] {
  return Object.freeze(rows.map((row) => Object.freeze(row.slice())));
}

function readWeight(weight: unknown): number {
  if (typeof weight !== "number" || !Number.isFinite(weight) || !(weight > 0)) {
    throw new RangeError("gridDijkstraSteps expects every weight to be a positive finite number.");
  }
  return weight;
}

function widthOf(grid: readonly (readonly GridCell[])[]): number {
  const first = grid[0];
  if (first === undefined || first.length === 0) {
    throw new RangeError("gridDijkstraSteps expects a rectangular grid.");
  }
  return first.length;
}

function placePoint(
  point: GridPoint,
  label: "start" | "goal",
  grid: readonly (readonly GridCell[])[],
  columns: number,
): GridPoint {
  const { row, column } = readPoint(point, label);
  if (!inside(grid, columns, row, column)) {
    throw new RangeError(`gridDijkstraSteps expects the ${label} cell to be on the grid.`);
  }
  if (cellAt(grid, row, column) !== "open") {
    throw new RangeError(`gridDijkstraSteps expects the ${label} cell to be open.`);
  }
  return Object.freeze({ row, column });
}

function readPoint(point: GridPoint, label: "start" | "goal"): { row: number; column: number } {
  const record = point as { row?: unknown; column?: unknown } | null;
  if (record === null || typeof record !== "object") {
    throw new RangeError(`gridDijkstraSteps expects the ${label} cell to be a point on the grid.`);
  }
  const { row, column } = record;
  if (typeof row !== "number" || typeof column !== "number" || !Number.isInteger(row) || !Number.isInteger(column)) {
    throw new RangeError(`gridDijkstraSteps expects the ${label} cell to use integer coordinates.`);
  }
  return { row, column };
}

function inside(
  grid: readonly (readonly GridCell[])[],
  columns: number,
  row: number,
  column: number,
): boolean {
  return row >= 0 && column >= 0 && row < grid.length && column < columns;
}

function cellAt(grid: readonly (readonly GridCell[])[], row: number, column: number): GridCell {
  const line = grid[row];
  const cell = line?.[column];
  if (cell === undefined) throw new RangeError("Grid index fell outside the grid.");
  return cell;
}

function weightAt(weights: readonly (readonly number[])[], row: number, column: number): number {
  const weight = weights[row]?.[column];
  if (weight === undefined || !Number.isFinite(weight)) {
    throw new RangeError("Weight index fell outside the grid.");
  }
  return weight;
}

function reconstruct(goal: Reach, nodes: ReadonlyMap<string, Reach>): readonly GridPoint[] {
  const path: GridPoint[] = [];
  const seen = new Set<string>();
  let cursor: Reach | null = goal;
  while (cursor !== null) {
    const id = key(cursor.cell);
    if (seen.has(id)) throw new Error("The path to the goal repeats a cell.");
    seen.add(id);
    path.push(cursor.cell);
    if (cursor.parent === null) break;
    const previous = nodes.get(key(cursor.parent));
    if (previous === undefined) throw new Error("The path to the goal is missing a parent.");
    cursor = previous;
  }
  path.reverse();
  return Object.freeze(path);
}

function snapshotEntries(nodes: readonly Reach[]): readonly GridDijkstraEntry[] {
  if (nodes.length === 0) return NO_ENTRIES;
  return Object.freeze(
    nodes.map((node) =>
      Object.freeze({
        cell: node.cell,
        distance: node.distance,
        parent: node.parent,
      }),
    ),
  );
}

function samePoint(left: GridPoint, right: GridPoint): boolean {
  return left.row === right.row && left.column === right.column;
}

function key(point: GridPoint): string {
  return keyOf(point.row, point.column);
}

function keyOf(row: number, column: number): string {
  return `${row},${column}`;
}

function step(
  grid: readonly (readonly GridCell[])[],
  weights: readonly (readonly number[])[],
  start: GridPoint,
  goal: GridPoint,
  action: GridDijkstraAction,
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): GridDijkstraStep {
  return {
    grid,
    weights,
    start,
    goal,
    action,
    cell,
    distance,
    frontier,
    settled,
    reached,
    path,
    line: codeLine(GRID_DIJKSTRA_CODE, GRID_DIJKSTRA_LINE[action]),
    message: describe(grid, weights, start, goal, action, cell, distance, frontier, settled, reached, path),
  };
}

function describe(
  grid: readonly (readonly GridCell[])[],
  weights: readonly (readonly number[])[],
  start: GridPoint,
  goal: GridPoint,
  action: GridDijkstraAction,
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): string {
  assertWeights(grid, weights);
  assertUnique(settled, "settled");
  assertUnique(frontier.map((entry) => entry.cell), "frontier");
  assertUnique(reached.map((entry) => entry.cell), "reached");
  assertDisjoint(frontier, settled);
  assertOpen(grid, settled);
  assertOpen(grid, frontier.map((entry) => entry.cell));
  assertReached(weights, start, settled, frontier, reached);
  assertFrontierOrder(frontier, reached);
  assertSettledOrder(settled, reached);
  switch (action) {
    case "insert":
      return describeInsert(start, cell, distance, frontier, settled, reached, path);
    case "settle":
      return describeSettle(goal, cell, distance, frontier, settled, reached, path);
    case "relax":
      return describeRelax(weights, cell, distance, frontier, settled, reached, path);
    case "found":
      return describeFound(weights, start, goal, cell, distance, frontier, settled, reached, path);
    case "no-path":
      return describeNoPath(goal, cell, distance, frontier, settled, reached, path);
    default: {
      const unexpected: never = action;
      throw new Error(`Unexpected grid search action: ${String(unexpected)}`);
    }
  }
}

function describeInsert(
  start: GridPoint,
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): string {
  if (path.length !== 0) throw new RangeError("An insert step reconstructs a path.");
  if (settled.length !== 0) throw new RangeError("An insert step settles a cell.");
  if (reached.length !== 1 || frontier.length !== 1) {
    throw new RangeError("An insert step does not leave only the start reached.");
  }
  const placed = requireCell(cell);
  const entry = onlyEntry(frontier);
  if (!samePoint(placed, start) || !samePoint(entry.cell, placed) || distance !== 0 || entry.distance !== 0) {
    throw new RangeError("The first insert is not the start cell at distance 0.");
  }
  if (entry.parent !== null) throw new RangeError("The start cell has a parent.");
  return `Insert ${formatPoint(placed)} at distance 0. It is the start. The frontier is ${formatEntry(entry)}, and no cell has been settled yet.`;
}

function describeSettle(
  goal: GridPoint,
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): string {
  if (path.length !== 0) throw new RangeError("A settle step reconstructs a path.");
  const placed = requireCell(cell);
  if (samePoint(placed, goal)) throw new RangeError("A settle step settles the goal.");
  assertSettledCell(placed, distance, frontier, settled, reached);
  return `Settle ${formatPoint(placed)} at distance ${formatDistance(requireDistance(distance))}. The frontier is now ${frontierPhrase(frontier)}, and the settled cells are ${formatCells(settled)}.`;
}

function describeRelax(
  weights: readonly (readonly number[])[],
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): string {
  if (path.length !== 0) throw new RangeError("A relax step reconstructs a path.");
  const placed = requireCell(cell);
  const value = requireDistance(distance);
  if (contains(settled, placed)) throw new RangeError("A relax step settles a cell.");
  const last = settled[settled.length - 1];
  if (last === undefined) throw new RangeError("A relax step has not settled a cell.");
  const entry = findEntry(reached, placed);
  const queued = findEntry(frontier, placed);
  if (
    entry.parent === null ||
    !samePoint(entry.parent, last) ||
    !samePoint(queued.cell, placed) ||
    entry.distance !== value ||
    queued.distance !== value ||
    queued.parent !== entry.parent
  ) {
    throw new RangeError("A relax step does not record the cheaper path from the cell just settled.");
  }
  if (!isNeighbor(last, placed)) throw new RangeError("A relax step is not a step along the grid.");
  const parent = findEntry(reached, last);
  const weight = weightAt(weights, placed.row, placed.column);
  if (parent.distance + weight !== value) {
    throw new RangeError("A relax step does not add the neighbor's weight.");
  }
  return `Relax ${formatPoint(placed)} to distance ${formatDistance(value)} through ${formatPoint(last)}. The frontier is now ${frontierPhrase(frontier)}, and the settled cells are ${formatCells(settled)}.`;
}

function describeFound(
  weights: readonly (readonly number[])[],
  start: GridPoint,
  goal: GridPoint,
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): string {
  const placed = requireCell(cell);
  if (!samePoint(placed, goal)) throw new RangeError("A found step does not settle the goal.");
  const value = requireDistance(distance);
  assertSettledCell(placed, value, frontier, settled, reached);
  assertPath(weights, start, placed, settled, reached, path, value);
  return `Settle ${formatPoint(placed)} at distance ${formatDistance(value)}. It is the goal. The lowest-cost path is ${formatCells(path)}, which costs ${formatDistance(value)}.`;
}

function describeNoPath(
  goal: GridPoint,
  cell: GridPoint | null,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
): string {
  if (cell !== null) throw new RangeError("A no-path step names a cell.");
  if (distance !== null) throw new RangeError("A no-path step names a distance.");
  if (path.length !== 0) throw new RangeError("A no-path step names a path.");
  if (frontier.length !== 0) throw new RangeError("A no-path step still has cells waiting.");
  if (settled.length === 0) throw new RangeError("A no-path step settled nothing.");
  if (contains(settled, goal) || reached.some((entry) => samePoint(entry.cell, goal))) {
    throw new RangeError("A no-path step already reached the goal.");
  }
  return `The frontier is empty, and ${formatPoint(goal)} was not reached. There is no path. The settled cells are ${formatCells(settled)}.`;
}

function assertSettledCell(
  cell: GridPoint,
  distance: number | null,
  frontier: readonly GridDijkstraEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
): void {
  const value = requireDistance(distance);
  const last = settled[settled.length - 1];
  if (last === undefined || !samePoint(last, cell)) {
    throw new RangeError("A settle step does not record the settled cell.");
  }
  if (frontier.some((entry) => samePoint(entry.cell, cell))) {
    throw new RangeError("A settle step leaves the cell on the frontier.");
  }
  const entry = findEntry(reached, cell);
  if (entry.distance !== value) throw new RangeError("A settle step does not record the settled distance.");
  const order = reachedIndex(reached, cell);
  for (const waiting of frontier) {
    if (waiting.distance < value) throw new RangeError("A settle step leaves a closer cell waiting.");
    if (waiting.distance === value && reachedIndex(reached, waiting.cell) < order) {
      throw new RangeError("A settle step breaks an equal-distance tie.");
    }
  }
}

function assertPath(
  weights: readonly (readonly number[])[],
  start: GridPoint,
  goal: GridPoint,
  settled: readonly GridPoint[],
  reached: readonly GridDijkstraEntry[],
  path: readonly GridPoint[],
  distance: number,
): void {
  const first = path[0];
  const last = path[path.length - 1];
  if (first === undefined || last === undefined || !samePoint(first, start) || !samePoint(last, goal)) {
    throw new RangeError("A found step does not reconstruct the path from the start to the goal.");
  }
  const seen = new Set<string>();
  let cost = 0;
  let cursor = findEntry(reached, goal);
  for (let index = path.length - 1; index >= 0; index -= 1) {
    const point = path[index];
    if (point === undefined) throw new RangeError("A found step is missing a path cell.");
    if (!samePoint(point, cursor.cell)) throw new RangeError("A lowest-cost path does not follow the parents.");
    if (!contains(settled, point)) throw new RangeError("A lowest-cost path leaves the settled cells.");
    const id = key(point);
    if (seen.has(id)) throw new RangeError("A lowest-cost path repeats a cell.");
    seen.add(id);
    if (index === 0) {
      if (cursor.parent !== null) throw new RangeError("The start of the path has a parent.");
      continue;
    }
    const previous = path[index - 1];
    if (previous === undefined || cursor.parent === null || !samePoint(cursor.parent, previous) || !isNeighbor(previous, point)) {
      throw new RangeError("A lowest-cost path is not a walk along the grid.");
    }
    cost += weightAt(weights, point.row, point.column);
    cursor = findEntry(reached, previous);
  }
  if (cost !== distance) throw new RangeError("A lowest-cost path does not add up to the goal distance.");
}

function assertReached(
  weights: readonly (readonly number[])[],
  start: GridPoint,
  settled: readonly GridPoint[],
  frontier: readonly GridDijkstraEntry[],
  reached: readonly GridDijkstraEntry[],
): void {
  const first = reached[0];
  if (first === undefined || !samePoint(first.cell, start) || first.parent !== null || first.distance !== 0) {
    throw new RangeError("The start is not the first reached cell at distance 0.");
  }
  const waiting = new Set(frontier.map((entry) => key(entry.cell)));
  const done = new Set(settled.map((point) => key(point)));
  if (waiting.size + done.size !== reached.length) {
    throw new RangeError("The frontier and the settled cells do not cover the reached cells.");
  }
  for (const entry of reached) {
    const id = key(entry.cell);
    const isSettled = done.has(id);
    const isWaiting = waiting.has(id);
    if (isSettled === isWaiting) throw new RangeError("A reached cell is not exactly settled or waiting.");
    if (entry.parent === null) {
      if (!samePoint(entry.cell, start)) throw new RangeError("A reached cell is missing its parent.");
      continue;
    }
    if (!(entry.distance > 0)) throw new RangeError("A reached distance is not positive.");
    if (!isNeighbor(entry.parent, entry.cell)) throw new RangeError("A parent is not a neighbor.");
    if (!done.has(key(entry.parent))) throw new RangeError("A parent has not been settled.");
    const parent = findEntry(reached, entry.parent);
    const weight = weightAt(weights, entry.cell.row, entry.cell.column);
    if (parent.distance + weight !== entry.distance) {
      throw new RangeError("A reached distance does not follow its parent.");
    }
    if (isWaiting) {
      const queued = findEntry(frontier, entry.cell);
      if (queued.distance !== entry.distance || queued.parent !== entry.parent) {
        throw new RangeError("The frontier does not match the reached cell.");
      }
    }
  }
}

function assertFrontierOrder(
  frontier: readonly GridDijkstraEntry[],
  reached: readonly GridDijkstraEntry[],
): void {
  for (let index = 1; index < frontier.length; index += 1) {
    const previous = frontier[index - 1];
    const current = frontier[index];
    if (previous === undefined || current === undefined) throw new RangeError("A frontier cell is missing.");
    if (current.distance < previous.distance) throw new RangeError("The frontier is not ordered by distance.");
    if (current.distance === previous.distance && reachedIndex(reached, current.cell) < reachedIndex(reached, previous.cell)) {
      throw new RangeError("The frontier breaks an equal-distance tie.");
    }
  }
}

function assertSettledOrder(settled: readonly GridPoint[], reached: readonly GridDijkstraEntry[]): void {
  let previous = -1;
  for (const cell of settled) {
    const distance = findEntry(reached, cell).distance;
    if (distance < previous) throw new RangeError("Settled cells are out of distance order.");
    previous = distance;
  }
}

function assertWeights(grid: readonly (readonly GridCell[])[], weights: readonly (readonly number[])[]): void {
  if (weights.length !== grid.length) throw new RangeError("The weight grid does not match the cell grid.");
  for (let row = 0; row < grid.length; row += 1) {
    const cells = grid[row];
    const line = weights[row];
    if (cells === undefined || line === undefined || line.length !== cells.length) {
      throw new RangeError("The weight grid does not match the cell grid.");
    }
    for (const weight of line) {
      if (!Number.isFinite(weight) || !(weight > 0)) {
        throw new RangeError("A weight is not a positive finite number.");
      }
    }
  }
}

function assertUnique(points: readonly GridPoint[], label: string): void {
  const seen = new Set<string>();
  for (const point of points) {
    const id = key(point);
    if (seen.has(id)) throw new RangeError(`A grid search step repeats a ${label} cell.`);
    seen.add(id);
  }
}

function assertDisjoint(frontier: readonly GridDijkstraEntry[], settled: readonly GridPoint[]): void {
  const seen = new Set(settled.map((point) => key(point)));
  for (const entry of frontier) {
    if (seen.has(key(entry.cell))) {
      throw new RangeError("A cell is on the frontier and in the settled cells.");
    }
  }
}

function assertOpen(grid: readonly (readonly GridCell[])[], points: readonly GridPoint[]): void {
  for (const point of points) {
    if (cellAt(grid, point.row, point.column) !== "open") {
      throw new RangeError("A grid search step leaves the open cells.");
    }
  }
}

function findEntry(entries: readonly GridDijkstraEntry[], point: GridPoint): GridDijkstraEntry {
  const entry = entries.find((item) => samePoint(item.cell, point));
  if (entry === undefined) throw new RangeError("A grid search step is missing a reached cell.");
  return entry;
}

function reachedIndex(reached: readonly GridDijkstraEntry[], point: GridPoint): number {
  const index = reached.findIndex((entry) => samePoint(entry.cell, point));
  if (index < 0) throw new RangeError("A grid search step is missing a reached cell.");
  return index;
}

function requireCell(cell: GridPoint | null): GridPoint {
  if (cell === null) throw new RangeError("A grid search step is missing its cell.");
  return cell;
}

function requireDistance(distance: number | null): number {
  if (distance === null || !Number.isFinite(distance) || distance < 0) {
    throw new RangeError("A grid search step is missing its distance.");
  }
  return distance;
}

function contains(points: readonly GridPoint[], point: GridPoint): boolean {
  return points.some((item) => samePoint(item, point));
}

function isNeighbor(left: GridPoint, right: GridPoint): boolean {
  return Math.abs(left.row - right.row) + Math.abs(left.column - right.column) === 1;
}

function frontierPhrase(frontier: readonly GridDijkstraEntry[]): string {
  if (frontier.length === 0) return "empty";
  if (frontier.length === 1) return formatEntry(onlyEntry(frontier));
  return `${formatEntries(frontier)}, closest first`;
}

function onlyEntry(entries: readonly GridDijkstraEntry[]): GridDijkstraEntry {
  const entry = entries[0];
  if (entry === undefined || entries.length !== 1) throw new RangeError("A frontier cell is missing.");
  return entry;
}

function formatEntries(entries: readonly GridDijkstraEntry[]): string {
  return entries.map((entry) => formatEntry(entry)).join(", ");
}

function formatEntry(entry: GridDijkstraEntry): string {
  return `${formatPoint(entry.cell)} at distance ${formatDistance(entry.distance)}`;
}

function formatCells(points: readonly GridPoint[]): string {
  return points.map((point) => formatPoint(point)).join(", ");
}

function formatPoint(point: GridPoint): string {
  return `(${point.row}, ${point.column})`;
}

function formatDistance(distance: number): string {
  if (!Number.isFinite(distance)) throw new RangeError("A distance is not finite.");
  return Object.is(distance, -0) ? "0" : String(distance);
}
