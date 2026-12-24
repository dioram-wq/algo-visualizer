import type { GridAstarAction, GridAstarEntry, GridAstarStep } from "./algorithms/grid-astar.ts";
import type { GridBfsAction, GridBfsStep, GridCell, GridPoint } from "./algorithms/grid-bfs.ts";
import type { GridDfsAction, GridDfsStep } from "./algorithms/grid-dfs.ts";
import type { GridDijkstraAction, GridDijkstraEntry, GridDijkstraStep } from "./algorithms/grid-dijkstra.ts";

/** Side of one drawn cell, in pixels. */
export const GRID_CELL_SIZE = 44;
/**
 * Side of one weighted cell, in pixels.
 * Dijkstra draws a weight and a distance, so the cell is taller than a hop-search cell.
 */
export const GRID_WEIGHTED_CELL_SIZE = 56;
/**
 * Side of one A* cell, in pixels.
 * A* draws a weight and g, h, and f, so the cell is wider than a Dijkstra cell.
 */
export const GRID_ASTAR_CELL_SIZE = 72;
/** Space between neighboring cells, in pixels. */
export const GRID_CELL_GAP = 8;

export type GridSearchKind = "bfs" | "dfs" | "dijkstra" | "astar";

/** Breadth-first and depth-first search. Weighted searches have their own frames. */
type HopSearchKind = Exclude<GridSearchKind, "dijkstra" | "astar">;

export type GridShade =
  | "wall"
  | "open"
  | "frontier"
  | "visited"
  | "settled"
  | "backtrack"
  | "current"
  | "path";

export interface GridCellView {
  readonly row: number;
  readonly column: number;
  readonly shade: GridShade;
  readonly start: boolean;
  readonly goal: boolean;
  /** Positive cell weight. Present on a weighted grid, including walls. */
  readonly weight?: number;
  /**
   * Best distance from the start. Null when this weighted cell has not been
   * reached. Absent on a hop search and on A*.
   */
  readonly distance?: number | null;
  /**
   * Best cost from the start. Null when this A* cell has not been reached.
   * Absent on every other search.
   */
  readonly g?: number | null;
  /**
   * Manhattan distance from this cell to the goal. Null when this A* cell
   * has not been reached. Absent on every other search.
   */
  readonly h?: number | null;
  /**
   * f = g + h. Null when this A* cell has not been reached. Absent on every
   * other search.
   */
  readonly f?: number | null;
}

export interface GridFrame {
  readonly cells: readonly (readonly GridCellView[])[];
  readonly width: number;
  readonly height: number;
  readonly reached: boolean;
  readonly blocked: boolean;
  /** Drawn cell side, in pixels. Absent when the frame uses `GRID_CELL_SIZE`. */
  readonly cellSize?: number;
}

export interface GridLegendItem {
  readonly shade: GridShade;
  readonly text: string;
}

interface GridDrawStep {
  readonly grid: readonly (readonly GridCell[])[];
  readonly start: GridPoint;
  readonly goal: GridPoint;
  readonly action: GridBfsAction | GridDfsAction;
  readonly cell: GridPoint | null;
  readonly frontier: readonly GridPoint[];
  readonly visited: readonly GridPoint[];
  readonly path: readonly GridPoint[];
}

/**
 * Map one breadth-first search step onto a grid of cell colors.
 * Walls stay walls. The cell this step enqueued or dequeued is current.
 * Other cells on the shortest path are path, but only after the goal is found.
 * Cells still in the queue are frontier, and cells already dequeued are visited.
 * The step's grid is not mutated.
 */
export function gridFrame(step: GridBfsStep): GridFrame {
  return drawGrid(
    {
      grid: step.grid,
      start: step.start,
      goal: step.goal,
      action: step.action,
      cell: step.cell,
      frontier: step.queue,
      visited: step.visited,
      path: step.path,
    },
    "bfs",
  );
}

/**
 * Map one depth-first search step onto a grid of cell colors.
 * Walls stay walls. The cell this step pushed is current.
 * A popped cell is current, unless the pop is a backtrack, which marks the
 * cell the search returned to. Other cells on the path the search followed
 * are path, but only after the goal is found. Cells still on the stack are
 * frontier, and cells already popped are visited. The step's grid is not mutated.
 */
export function gridDfsFrame(step: GridDfsStep): GridFrame {
  return drawGrid(
    {
      grid: step.grid,
      start: step.start,
      goal: step.goal,
      action: step.action,
      cell: step.cell,
      frontier: step.stack,
      visited: step.visited,
      path: step.path,
    },
    "dfs",
  );
}

/** Short caption under the grid for the current step. */
export function gridResultLabel(
  step: {
    readonly action: GridBfsAction | GridDfsAction;
    readonly path: readonly GridPoint[];
  },
  kind: HopSearchKind = "bfs",
): string {
  switch (step.action) {
    case "enqueue":
      return "enqueued";
    case "push":
      return "pushed";
    case "visit":
      return "visited";
    case "backtrack":
      return "backtracked";
    case "found":
      return pathCaption(step.path.length, kind);
    case "no-path":
      return "no path";
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected grid search action: ${String(unexpected)}`);
    }
  }
}

/**
 * Short caption under a weighted grid.
 * A found step names the lowest cost. Earlier steps name the distance of the
 * cell just inserted, settled, or relaxed.
 */
export function gridDijkstraResultLabel(step: {
  readonly action: GridDijkstraAction;
  readonly distance: number | null;
  readonly path: readonly GridPoint[];
}): string {
  switch (step.action) {
    case "insert":
      return `inserted, distance ${shownDistance(step.distance)}`;
    case "settle":
      return `settled, distance ${shownDistance(step.distance)}`;
    case "relax":
      return `relaxed, distance ${shownDistance(step.distance)}`;
    case "found":
      if (step.path.length === 0) throw new RangeError("A found step is missing its path.");
      return `lowest-cost path, cost ${shownDistance(step.distance)}`;
    case "no-path":
      if (step.distance !== null) throw new RangeError("A no-path step names a distance.");
      if (step.path.length !== 0) throw new RangeError("A no-path step names a path.");
      return "no path";
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected grid search action: ${String(unexpected)}`);
    }
  }
}

/**
 * Short caption under an A* grid.
 * A found step names the lowest cost. Earlier steps name the g, h, and f of
 * the cell just inserted, settled, or relaxed.
 */
export function gridAstarResultLabel(step: {
  readonly action: GridAstarAction;
  readonly g: number | null;
  readonly h: number | null;
  readonly f: number | null;
  readonly path: readonly GridPoint[];
}): string {
  switch (step.action) {
    case "insert":
      return `inserted, ${scorePhrase(step)}`;
    case "settle":
      return `settled, ${scorePhrase(step)}`;
    case "relax":
      return `relaxed, ${scorePhrase(step)}`;
    case "found":
      if (step.path.length === 0) throw new RangeError("A found step is missing its path.");
      return `lowest-cost path, cost ${shownScore(step.g, "g")}`;
    case "no-path":
      if (step.g !== null) throw new RangeError("A no-path step names a g.");
      if (step.h !== null) throw new RangeError("A no-path step names an h.");
      if (step.f !== null) throw new RangeError("A no-path step names an f.");
      if (step.path.length !== 0) throw new RangeError("A no-path step names a path.");
      return "no path";
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected grid search action: ${String(unexpected)}`);
    }
  }
}

/** Accessible name for one drawn cell, including why it is colored. */
export function gridCellLabel(cell: GridCellView, kind: GridSearchKind = "bfs"): string {
  const place = `row ${cell.row}, column ${cell.column}`;
  const name = cellName(cell);
  const parts = [`${name} at ${place}`];
  if (cell.weight !== undefined && cell.shade !== "wall") {
    parts.push(`weight ${formatGridNumber(cell.weight)}`);
    if (cell.distance !== undefined && cell.distance !== null) {
      parts.push(`distance ${formatGridNumber(cell.distance)}`);
    }
    if (cell.g !== undefined && cell.g !== null) parts.push(`g ${formatGridNumber(cell.g)}`);
    if (cell.h !== undefined && cell.h !== null) parts.push(`h ${formatGridNumber(cell.h)}`);
    if (cell.f !== undefined && cell.f !== null) parts.push(`f ${formatGridNumber(cell.f)}`);
  }
  const state = cellState(cell.shade, kind);
  if (state !== null) parts.push(state);
  return parts.join(", ");
}

/** Accessible name for the whole grid at this step. */
export function gridBoardLabel(
  frame: Pick<GridFrame, "blocked" | "reached">,
  kind: GridSearchKind = "bfs",
): string {
  const name = boardName(kind);
  if (frame.blocked) return `${name}, no path`;
  if (frame.reached) return `${name}, ${reachedName(kind)}`;
  return name;
}

/** Legend entries for the grid, in swatch order. Depth-first search names the stack and a backtrack. */
export function gridLegend(kind: GridSearchKind = "bfs"): readonly GridLegendItem[] {
  if (kind === "dijkstra" || kind === "astar") {
    return [
      { shade: "wall", text: "wall" },
      { shade: "frontier", text: "frontier" },
      { shade: "settled", text: "settled" },
      { shade: "current", text: "current" },
      { shade: "path", text: "path" },
    ];
  }
  const items: GridLegendItem[] = [
    { shade: "wall", text: "wall" },
    { shade: "frontier", text: kind === "dfs" ? "stack" : "frontier" },
    { shade: "visited", text: "visited" },
  ];
  if (kind === "dfs") items.push({ shade: "backtrack", text: "backtracked" });
  items.push({ shade: "current", text: "current" }, { shade: "path", text: "path" });
  return items;
}

/**
 * Map one Dijkstra step onto a grid of cell colors, weights, and distances.
 * Walls stay walls. The cell this step inserted, settled, or relaxed is current.
 * Other cells on the lowest-cost path are path, but only after the goal is settled.
 * Cells still in the frontier are frontier, and cells already settled are settled.
 * Every open cell carries its weight. A reached cell also carries its best distance.
 * The step's grid and weights are not mutated.
 */
export function gridDijkstraFrame(step: GridDijkstraStep): GridFrame {
  const columns = widthOf(step.grid);
  const rows = step.grid.length;
  assertWeightGrid(step.grid, step.weights);
  const current = readDijkstraCurrent(step, rows, columns);
  requireOpenPoint(step.grid, step.start, columns, "start");
  requireOpenPoint(step.grid, step.goal, columns, "goal");
  if (step.action === "found") {
    if (step.path.length === 0) throw new RangeError("A found step is missing its path.");
  } else if (step.path.length !== 0) {
    throw new RangeError("A grid step names a path before the goal is found.");
  }

  const frontier = pointSet(
    step.frontier.map((entry) => entry.cell),
    rows,
    columns,
    "frontier",
  );
  const settled = pointSet(step.settled, rows, columns, "settled");
  const path = pointSet(step.path, rows, columns, "path");
  for (const id of frontier) {
    if (settled.has(id)) throw new RangeError("A cell is on the frontier and in the settled cells.");
  }
  const reached = reachedMap(step.reached, rows, columns);
  assertCovered(frontier, settled, reached);
  assertFrontierDistances(step.frontier, reached);
  if (current !== null) assertCurrent(step, current, frontier, settled, path, reached);

  const cells: GridCellView[][] = [];
  for (let row = 0; row < rows; row += 1) {
    const line = step.grid[row];
    const weightLine = step.weights[row];
    if (line === undefined || weightLine === undefined) throw new RangeError("A grid frame is missing a row.");
    const placed: GridCellView[] = [];
    for (let column = 0; column < columns; column += 1) {
      const cellKind = line[column];
      const weight = weightLine[column];
      if (cellKind !== "open" && cellKind !== "wall") {
        throw new RangeError("A grid frame expects open or wall cells.");
      }
      if (weight === undefined) throw new RangeError("A grid frame is missing a weight.");
      const id = key(row, column);
      const onPath = path.has(id);
      const inFrontier = frontier.has(id);
      const inSettled = settled.has(id);
      const isCurrent = current !== null && current.row === row && current.column === column;
      if (cellKind === "wall" && (onPath || inFrontier || inSettled || isCurrent)) {
        throw new RangeError("A wall is part of the search.");
      }
      const recorded = reached.get(id);
      placed.push({
        row,
        column,
        shade: weightedShade(cellKind, isCurrent, onPath, inFrontier, inSettled),
        start: step.start.row === row && step.start.column === column,
        goal: step.goal.row === row && step.goal.column === column,
        weight,
        distance: recorded === undefined ? null : recorded.distance,
      });
    }
    cells.push(placed);
  }

  return {
    cells,
    width: gridSpan(columns, GRID_WEIGHTED_CELL_SIZE),
    height: gridSpan(rows, GRID_WEIGHTED_CELL_SIZE),
    reached: step.action === "found",
    blocked: step.action === "no-path",
    cellSize: GRID_WEIGHTED_CELL_SIZE,
  };
}

/**
 * Map one A* step onto a grid of cell colors, weights, and g, h, and f.
 * Walls stay walls. The cell this step inserted, settled, or relaxed is current.
 * Other cells on the lowest-cost path are path, but only after the goal is settled.
 * Cells still in the frontier are frontier, and cells already settled are settled.
 * Every open cell carries its weight. A reached cell also carries its g, h, and f.
 * The step's grid and weights are not mutated.
 */
export function gridAstarFrame(step: GridAstarStep): GridFrame {
  const columns = widthOf(step.grid);
  const rows = step.grid.length;
  assertWeightGrid(step.grid, step.weights);
  const current = readAstarCurrent(step, rows, columns);
  requireOpenPoint(step.grid, step.start, columns, "start");
  requireOpenPoint(step.grid, step.goal, columns, "goal");
  if (step.action === "found") {
    if (step.path.length === 0) throw new RangeError("A found step is missing its path.");
  } else if (step.path.length !== 0) {
    throw new RangeError("A grid step names a path before the goal is found.");
  }

  const frontier = pointSet(
    step.frontier.map((entry) => entry.cell),
    rows,
    columns,
    "frontier",
  );
  const settled = pointSet(step.settled, rows, columns, "settled");
  const path = pointSet(step.path, rows, columns, "path");
  for (const id of frontier) {
    if (settled.has(id)) throw new RangeError("A cell is on the frontier and in the settled cells.");
  }
  const reached = astarReachedMap(step.reached, step.goal, rows, columns);
  assertCovered(frontier, settled, reached);
  assertFrontierScores(step.frontier, reached);
  if (current !== null) assertAstarCurrent(step, current, frontier, settled, path, reached);

  const cells: GridCellView[][] = [];
  for (let row = 0; row < rows; row += 1) {
    const line = step.grid[row];
    const weightLine = step.weights[row];
    if (line === undefined || weightLine === undefined) throw new RangeError("A grid frame is missing a row.");
    const placed: GridCellView[] = [];
    for (let column = 0; column < columns; column += 1) {
      const cellKind = line[column];
      const weight = weightLine[column];
      if (cellKind !== "open" && cellKind !== "wall") {
        throw new RangeError("A grid frame expects open or wall cells.");
      }
      if (weight === undefined) throw new RangeError("A grid frame is missing a weight.");
      const id = key(row, column);
      const onPath = path.has(id);
      const inFrontier = frontier.has(id);
      const inSettled = settled.has(id);
      const isCurrent = current !== null && current.row === row && current.column === column;
      if (cellKind === "wall" && (onPath || inFrontier || inSettled || isCurrent)) {
        throw new RangeError("A wall is part of the search.");
      }
      const recorded = reached.get(id);
      placed.push({
        row,
        column,
        shade: weightedShade(cellKind, isCurrent, onPath, inFrontier, inSettled),
        start: step.start.row === row && step.start.column === column,
        goal: step.goal.row === row && step.goal.column === column,
        weight,
        g: recorded === undefined ? null : recorded.g,
        h: recorded === undefined ? null : recorded.h,
        f: recorded === undefined ? null : recorded.f,
      });
    }
    cells.push(placed);
  }

  return {
    cells,
    width: gridSpan(columns, GRID_ASTAR_CELL_SIZE),
    height: gridSpan(rows, GRID_ASTAR_CELL_SIZE),
    reached: step.action === "found",
    blocked: step.action === "no-path",
    cellSize: GRID_ASTAR_CELL_SIZE,
  };
}

function drawGrid(step: GridDrawStep, kind: HopSearchKind): GridFrame {
  const columns = widthOf(step.grid);
  const rows = step.grid.length;
  const current = readCurrent(step, rows, columns);
  requireOpenPoint(step.grid, step.start, columns, "start");
  requireOpenPoint(step.grid, step.goal, columns, "goal");
  if (step.action === "found") {
    if (step.path.length === 0) throw new RangeError("A found step is missing its path.");
  } else if (step.path.length !== 0) {
    throw new RangeError("A grid step names a path before the goal is found.");
  }

  const frontierName = kind === "dfs" ? "stack" : "frontier";
  const frontier = pointSet(step.frontier, rows, columns, frontierName);
  const visited = pointSet(step.visited, rows, columns, "visited");
  const path = pointSet(step.path, rows, columns, "path");
  assertDisjoint(frontier, visited, kind);
  if (current !== null) {
    const id = key(current.row, current.column);
    if ((step.action === "enqueue" || step.action === "push") && !frontier.has(id)) {
      throw new RangeError(leftOutMessage(step.action));
    }
    if (
      (step.action === "visit" || step.action === "backtrack" || step.action === "found") &&
      !visited.has(id)
    ) {
      throw new RangeError(
        kind === "dfs"
          ? "A popped cell is missing from the visited cells."
          : "A dequeued cell is missing from the visited cells.",
      );
    }
    if (step.action === "found" && !path.has(id)) {
      throw new RangeError("A found step leaves the goal off the path.");
    }
  }

  const cells: GridCellView[][] = [];
  for (let row = 0; row < rows; row += 1) {
    const line = step.grid[row];
    if (line === undefined) throw new RangeError("A grid frame is missing a row.");
    const placed: GridCellView[] = [];
    for (let column = 0; column < columns; column += 1) {
      const cellKind = line[column];
      if (cellKind !== "open" && cellKind !== "wall") {
        throw new RangeError("A grid frame expects open or wall cells.");
      }
      const id = key(row, column);
      const onPath = path.has(id);
      const inFrontier = frontier.has(id);
      const inVisited = visited.has(id);
      const isCurrent = current !== null && current.row === row && current.column === column;
      if (cellKind === "wall" && (onPath || inFrontier || inVisited || isCurrent)) {
        throw new RangeError("A wall is part of the search.");
      }
      placed.push({
        row,
        column,
        shade: shadeOf(cellKind, isCurrent, step.action === "backtrack" && isCurrent, onPath, inFrontier, inVisited),
        start: step.start.row === row && step.start.column === column,
        goal: step.goal.row === row && step.goal.column === column,
      });
    }
    cells.push(placed);
  }

  return {
    cells,
    width: gridSpan(columns),
    height: gridSpan(rows),
    reached: step.action === "found",
    blocked: step.action === "no-path",
  };
}

function cellName(cell: GridCellView): string {
  if (cell.start && cell.goal) return "start and goal";
  if (cell.start) return "start";
  if (cell.goal) return "goal";
  if (cell.shade === "wall") return "wall";
  return "open cell";
}

function cellState(shade: GridShade, kind: GridSearchKind): string | null {
  switch (shade) {
    case "wall":
    case "open":
      return null;
    case "frontier":
      return kind === "dfs" ? "on the stack" : "in the frontier";
    case "visited":
      return "visited";
    case "settled":
      return "settled";
    case "backtrack":
      return "backtracked";
    case "current":
      return "current";
    case "path":
      if (kind === "dfs") return "on the path";
      if (kind === "dijkstra" || kind === "astar") return "on the lowest-cost path";
      return "on the shortest path";
    default: {
      const unexpected: never = shade;
      throw new Error(`Unexpected grid shade: ${String(unexpected)}`);
    }
  }
}

function boardName(kind: GridSearchKind): string {
  switch (kind) {
    case "dfs":
      return "Depth-first search grid";
    case "dijkstra":
      return "Dijkstra grid";
    case "astar":
      return "A* grid";
    case "bfs":
      return "Breadth-first search grid";
    default: {
      const unexpected: never = kind;
      throw new Error(`Unexpected grid search: ${String(unexpected)}`);
    }
  }
}

function reachedName(kind: GridSearchKind): string {
  switch (kind) {
    case "dfs":
      return "path";
    case "dijkstra":
    case "astar":
      return "lowest-cost path";
    case "bfs":
      return "shortest path";
    default: {
      const unexpected: never = kind;
      throw new Error(`Unexpected grid search: ${String(unexpected)}`);
    }
  }
}

function shownDistance(distance: number | null): string {
  if (distance === null || !Number.isFinite(distance) || distance < 0) {
    throw new RangeError("A grid step is missing its distance.");
  }
  return formatGridNumber(distance);
}

function shownScore(value: number | null, label: "g" | "h" | "f"): string {
  if (value === null || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`A grid step is missing its ${label}.`);
  }
  return formatGridNumber(value);
}

function scorePhrase(step: {
  readonly g: number | null;
  readonly h: number | null;
  readonly f: number | null;
}): string {
  const g = shownScore(step.g, "g");
  const h = shownScore(step.h, "h");
  const f = shownScore(step.f, "f");
  if (step.g !== null && step.h !== null && step.f !== null && step.g + step.h !== step.f) {
    throw new RangeError("A grid step does not record f = g + h.");
  }
  return `g ${g}, h ${h}, f ${f}`;
}

function formatGridNumber(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError("A grid number is not finite.");
  return Object.is(value, -0) ? "0" : String(value);
}

function pathCaption(length: number, kind: HopSearchKind): string {
  const distance = length - 1;
  const name = kind === "dfs" ? "path" : "shortest path";
  if (distance === 1) return `${name}, 1 step`;
  return `${name}, ${distance} steps`;
}

function leftOutMessage(action: "enqueue" | "push"): string {
  if (action === "enqueue") return "An enqueue step leaves its cell out of the frontier.";
  return "A push step leaves its cell out of the stack.";
}

function shadeOf(
  kind: GridCell,
  current: boolean,
  backtrack: boolean,
  onPath: boolean,
  inFrontier: boolean,
  inVisited: boolean,
): GridShade {
  if (kind === "wall") return "wall";
  if (backtrack) return "backtrack";
  if (current) return "current";
  if (onPath) return "path";
  if (inFrontier) return "frontier";
  if (inVisited) return "visited";
  return "open";
}

function gridSpan(count: number, cellSize: number = GRID_CELL_SIZE): number {
  return count * cellSize + Math.max(0, count - 1) * GRID_CELL_GAP;
}

function weightedShade(
  kind: GridCell,
  current: boolean,
  onPath: boolean,
  inFrontier: boolean,
  inSettled: boolean,
): GridShade {
  if (kind === "wall") return "wall";
  if (current) return "current";
  if (onPath) return "path";
  if (inFrontier) return "frontier";
  if (inSettled) return "settled";
  return "open";
}

function readDijkstraCurrent(step: GridDijkstraStep, rows: number, columns: number): GridPoint | null {
  if (step.action === "no-path") {
    if (step.cell !== null) throw new RangeError("A no-path step names a cell.");
    if (step.distance !== null) throw new RangeError("A no-path step names a distance.");
    return null;
  }
  if (step.cell === null) throw new RangeError("A grid step is missing its cell.");
  requireInside(step.cell, rows, columns, "current");
  shownDistance(step.distance);
  return step.cell;
}

function readAstarCurrent(step: GridAstarStep, rows: number, columns: number): GridPoint | null {
  if (step.action === "no-path") {
    if (step.cell !== null) throw new RangeError("A no-path step names a cell.");
    if (step.g !== null) throw new RangeError("A no-path step names a g.");
    if (step.h !== null) throw new RangeError("A no-path step names an h.");
    if (step.f !== null) throw new RangeError("A no-path step names an f.");
    return null;
  }
  if (step.cell === null) throw new RangeError("A grid step is missing its cell.");
  requireInside(step.cell, rows, columns, "current");
  shownScore(step.g, "g");
  shownScore(step.h, "h");
  shownScore(step.f, "f");
  if (step.g !== null && step.h !== null && step.f !== null && step.g + step.h !== step.f) {
    throw new RangeError("A grid step does not record f = g + h.");
  }
  return step.cell;
}

function assertWeightGrid(grid: readonly (readonly GridCell[])[], weights: readonly (readonly number[])[]): void {
  if (weights.length !== grid.length) throw new RangeError("The weight grid does not match the cell grid.");
  for (let row = 0; row < grid.length; row += 1) {
    const cells = grid[row];
    const line = weights[row];
    if (cells === undefined || line === undefined || line.length !== cells.length) {
      throw new RangeError("The weight grid does not match the cell grid.");
    }
    for (const weight of line) {
      if (typeof weight !== "number" || !Number.isFinite(weight) || !(weight > 0)) {
        throw new RangeError("A weight is not a positive finite number.");
      }
    }
  }
}

function reachedMap(
  entries: readonly GridDijkstraEntry[],
  rows: number,
  columns: number,
): Map<string, GridDijkstraEntry> {
  const seen = new Map<string, GridDijkstraEntry>();
  for (const entry of entries) {
    requireInside(entry.cell, rows, columns, "reached");
    if (!Number.isFinite(entry.distance) || entry.distance < 0) {
      throw new RangeError("A reached distance is not usable.");
    }
    const id = key(entry.cell.row, entry.cell.column);
    if (seen.has(id)) throw new RangeError("A reached cell is repeated.");
    seen.set(id, entry);
  }
  return seen;
}

function astarReachedMap(
  entries: readonly GridAstarEntry[],
  goal: GridPoint,
  rows: number,
  columns: number,
): Map<string, GridAstarEntry> {
  const seen = new Map<string, GridAstarEntry>();
  for (const entry of entries) {
    requireInside(entry.cell, rows, columns, "reached");
    if (!Number.isFinite(entry.g) || entry.g < 0) {
      throw new RangeError("A reached g is not usable.");
    }
    if (!Number.isFinite(entry.h) || entry.h < 0) {
      throw new RangeError("A reached h is not usable.");
    }
    if (!Number.isFinite(entry.f) || entry.f < 0) {
      throw new RangeError("A reached f is not usable.");
    }
    if (entry.h !== manhattan(entry.cell, goal)) {
      throw new RangeError("A reached h is not the Manhattan distance to the goal.");
    }
    if (entry.g + entry.h !== entry.f) {
      throw new RangeError("A reached f is not g + h.");
    }
    const id = key(entry.cell.row, entry.cell.column);
    if (seen.has(id)) throw new RangeError("A reached cell is repeated.");
    seen.set(id, entry);
  }
  return seen;
}

function assertCovered(
  frontier: ReadonlySet<string>,
  settled: ReadonlySet<string>,
  reached: ReadonlyMap<string, unknown>,
): void {
  if (frontier.size + settled.size !== reached.size) {
    throw new RangeError("The frontier and the settled cells do not cover the reached cells.");
  }
  for (const id of reached.keys()) {
    const waiting = frontier.has(id);
    const done = settled.has(id);
    if (waiting === done) throw new RangeError("A reached cell is not exactly settled or waiting.");
  }
}

function assertFrontierDistances(
  frontier: readonly GridDijkstraEntry[],
  reached: ReadonlyMap<string, GridDijkstraEntry>,
): void {
  for (const entry of frontier) {
    const recorded = reached.get(key(entry.cell.row, entry.cell.column));
    if (recorded === undefined) throw new RangeError("A frontier cell is missing from the reached cells.");
    if (recorded.distance !== entry.distance) {
      throw new RangeError("A frontier distance does not match the reached cell.");
    }
  }
}

function assertFrontierScores(
  frontier: readonly GridAstarEntry[],
  reached: ReadonlyMap<string, GridAstarEntry>,
): void {
  for (const entry of frontier) {
    const recorded = reached.get(key(entry.cell.row, entry.cell.column));
    if (recorded === undefined) throw new RangeError("A frontier cell is missing from the reached cells.");
    if (recorded.g !== entry.g || recorded.h !== entry.h || recorded.f !== entry.f) {
      throw new RangeError("A frontier score does not match the reached cell.");
    }
  }
}

function assertCurrent(
  step: GridDijkstraStep,
  current: GridPoint,
  frontier: ReadonlySet<string>,
  settled: ReadonlySet<string>,
  path: ReadonlySet<string>,
  reached: ReadonlyMap<string, GridDijkstraEntry>,
): void {
  const id = key(current.row, current.column);
  const recorded = reached.get(id);
  if (recorded === undefined) throw new RangeError("The current cell has not been reached.");
  if (recorded.distance !== step.distance) {
    throw new RangeError("The current distance does not match the reached cell.");
  }
  if (step.action === "insert" || step.action === "relax") {
    if (!frontier.has(id)) throw new RangeError("A frontier step leaves its cell out of the frontier.");
    if (settled.has(id)) throw new RangeError("A frontier step settles its cell.");
    return;
  }
  if (step.action === "settle" || step.action === "found") {
    if (!settled.has(id)) throw new RangeError("A settled cell is missing from the settled cells.");
    if (frontier.has(id)) throw new RangeError("A settled cell is still on the frontier.");
  }
  if (step.action === "found" && !path.has(id)) {
    throw new RangeError("A found step leaves the goal off the path.");
  }
}

function assertAstarCurrent(
  step: GridAstarStep,
  current: GridPoint,
  frontier: ReadonlySet<string>,
  settled: ReadonlySet<string>,
  path: ReadonlySet<string>,
  reached: ReadonlyMap<string, GridAstarEntry>,
): void {
  const id = key(current.row, current.column);
  const recorded = reached.get(id);
  if (recorded === undefined) throw new RangeError("The current cell has not been reached.");
  if (recorded.g !== step.g || recorded.h !== step.h || recorded.f !== step.f) {
    throw new RangeError("The current score does not match the reached cell.");
  }
  if (step.action === "insert" || step.action === "relax") {
    if (!frontier.has(id)) throw new RangeError("A frontier step leaves its cell out of the frontier.");
    if (settled.has(id)) throw new RangeError("A frontier step settles its cell.");
    return;
  }
  if (step.action === "settle" || step.action === "found") {
    if (!settled.has(id)) throw new RangeError("A settled cell is missing from the settled cells.");
    if (frontier.has(id)) throw new RangeError("A settled cell is still on the frontier.");
  }
  if (step.action === "found" && !path.has(id)) {
    throw new RangeError("A found step leaves the goal off the path.");
  }
}

function manhattan(left: GridPoint, right: GridPoint): number {
  return Math.abs(left.row - right.row) + Math.abs(left.column - right.column);
}

function widthOf(grid: readonly (readonly GridCell[])[]): number {
  const first = grid[0];
  if (first === undefined || first.length === 0) {
    throw new RangeError("A grid frame expects a rectangular grid.");
  }
  for (const row of grid) {
    if (row.length !== first.length) {
      throw new RangeError("A grid frame expects a rectangular grid.");
    }
  }
  return first.length;
}

function readCurrent(step: GridDrawStep, rows: number, columns: number): GridPoint | null {
  if (step.action === "no-path") {
    if (step.cell !== null) throw new RangeError("A no-path step names a cell.");
    return null;
  }
  if (step.cell === null) throw new RangeError("A grid step is missing its cell.");
  requireInside(step.cell, rows, columns, "current");
  return step.cell;
}

function requireOpenPoint(
  grid: readonly (readonly GridCell[])[],
  point: GridPoint,
  columns: number,
  label: "start" | "goal",
): void {
  requireInside(point, grid.length, columns, label);
  const kind = grid[point.row]?.[point.column];
  if (kind === "wall") throw new RangeError(`The ${label} cell is a wall.`);
  if (kind !== "open") throw new RangeError("A grid frame expects open or wall cells.");
}

function requireInside(point: GridPoint, rows: number, columns: number, label: string): void {
  if (
    !Number.isInteger(point.row) ||
    !Number.isInteger(point.column) ||
    point.row < 0 ||
    point.column < 0 ||
    point.row >= rows ||
    point.column >= columns
  ) {
    throw new RangeError(`The ${label} cell is off the grid.`);
  }
}

function pointSet(
  points: readonly GridPoint[],
  rows: number,
  columns: number,
  label: string,
): Set<string> {
  const seen = new Set<string>();
  for (const point of points) {
    requireInside(point, rows, columns, label);
    const id = key(point.row, point.column);
    if (seen.has(id)) throw new RangeError(`A ${label} cell is repeated.`);
    seen.add(id);
  }
  return seen;
}

function assertDisjoint(
  frontier: ReadonlySet<string>,
  visited: ReadonlySet<string>,
  kind: HopSearchKind,
): void {
  for (const id of frontier) {
    if (visited.has(id)) {
      throw new RangeError(
        kind === "dfs"
          ? "A cell is on the stack and in the visited cells."
          : "A cell is in the frontier and the visited cells.",
      );
    }
  }
}

function key(row: number, column: number): string {
  return `${row},${column}`;
}
