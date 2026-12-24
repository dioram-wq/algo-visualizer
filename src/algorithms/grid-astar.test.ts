import { describe, expect, it } from "vitest";
import { gridBfsSteps, type GridCell, type GridPoint } from "./grid-bfs.ts";
import { gridDijkstraSteps } from "./grid-dijkstra.ts";
import {
  gridAstarSteps,
  type GridAstarEntry,
  type GridAstarStep,
} from "./grid-astar.ts";

function cells(rows: readonly string[]): GridCell[][] {
  return rows.map((row) =>
    [...row].map((symbol) => {
      if (symbol === ".") return "open";
      if (symbol === "#") return "wall";
      throw new Error(`Unexpected grid symbol ${symbol}.`);
    }),
  );
}

function at(row: number, column: number): GridPoint {
  return { row, column };
}

function ones(grid: readonly (readonly GridCell[])[]): number[][] {
  return grid.map((row) => row.map(() => 1));
}

function outline(steps: readonly GridAstarStep[]) {
  return steps.map((current) => ({
    action: current.action,
    cell: current.cell === null ? null : { row: current.cell.row, column: current.cell.column },
    g: current.g,
    h: current.h,
    f: current.f,
    frontier: current.frontier.map(entryOf),
    settled: current.settled.map(pointOf),
    reached: current.reached.map(entryOf),
    path: current.path.map(pointOf),
    message: current.message,
  }));
}

function pointOf(point: GridPoint) {
  return { row: point.row, column: point.column };
}

function entryOf(entry: GridAstarEntry) {
  return {
    cell: pointOf(entry.cell),
    g: entry.g,
    h: entry.h,
    f: entry.f,
    parent: entry.parent === null ? null : pointOf(entry.parent),
  };
}

function row(
  action: GridAstarStep["action"],
  cell: GridPoint | null,
  g: number | null,
  h: number | null,
  f: number | null,
  frontier: readonly GridAstarEntry[],
  settled: readonly GridPoint[],
  reached: readonly GridAstarEntry[],
  path: readonly GridPoint[],
  message: string,
) {
  return {
    action,
    cell: cell === null ? null : pointOf(cell),
    g,
    h,
    f,
    frontier: frontier.map(entryOf),
    settled: settled.map(pointOf),
    reached: reached.map(entryOf),
    path: path.map(pointOf),
    message,
  };
}

function entry(cell: GridPoint, g: number, h: number, parent: GridPoint | null): GridAstarEntry {
  return { cell, g, h, f: g + h, parent };
}

function key(point: GridPoint): string {
  return `${point.row},${point.column}`;
}

function same(left: GridPoint, right: GridPoint): boolean {
  return left.row === right.row && left.column === right.column;
}

function manhattan(left: GridPoint, right: GridPoint): number {
  return Math.abs(left.row - right.row) + Math.abs(left.column - right.column);
}

/**
 * The frontier stays ordered by f, then by h, then by the order cells were
 * reached. Settling takes the front. A relax comes from the cell just settled.
 */
function expectSearch(
  steps: readonly GridAstarStep[],
  source: readonly (readonly GridCell[])[],
  weightSource: readonly (readonly number[])[] | undefined,
  start: GridPoint,
  goal: GridPoint,
): void {
  expect(steps.length).toBeGreaterThan(0);
  const opening = steps[0];
  if (opening === undefined) throw new Error("Missing the first step.");
  const expectedWeights = weightSource ?? ones(source);
  const startH = manhattan(start, goal);
  expect(opening.action).toBe("insert");
  expect(opening.cell).toBe(opening.start);
  expect(opening.g).toBe(0);
  expect(opening.h).toBe(startH);
  expect(opening.f).toBe(startH);
  expect(opening.settled).toEqual([]);
  expect(opening.path).toEqual([]);
  expect(opening.frontier).toEqual([entry(opening.start, 0, startH, null)]);
  expect(opening.reached).toEqual([entry(opening.start, 0, startH, null)]);
  expect(opening.weights).toEqual(expectedWeights);

  for (let index = 0; index < steps.length; index += 1) {
    const current = steps[index];
    if (current === undefined) throw new Error("Missing a step.");
    expect(current.grid).toBe(opening.grid);
    expect(current.weights).toBe(opening.weights);
    expect(current.start).toBe(opening.start);
    expect(current.goal).toBe(opening.goal);
    expect(current.start).toEqual(start);
    expect(current.goal).toEqual(goal);
    expect(current.grid).toEqual(source);
    expect(current.weights).toEqual(expectedWeights);
    expect(current.message.length).toBeGreaterThan(0);
    expect(Object.isFrozen(current.grid)).toBe(true);
    expect(Object.isFrozen(current.weights)).toBe(true);
    expect(Object.isFrozen(current.start)).toBe(true);
    expect(Object.isFrozen(current.goal)).toBe(true);
    expect(Object.isFrozen(current.frontier)).toBe(true);
    expect(Object.isFrozen(current.settled)).toBe(true);
    expect(Object.isFrozen(current.reached)).toBe(true);
    expect(Object.isFrozen(current.path)).toBe(true);
    if (current.cell !== null) expect(Object.isFrozen(current.cell)).toBe(true);
    for (const line of current.grid) expect(Object.isFrozen(line)).toBe(true);
    for (const line of current.weights) expect(Object.isFrozen(line)).toBe(true);
    for (const item of [...current.frontier, ...current.reached]) expect(Object.isFrozen(item)).toBe(true);

    expect(current.reached[0]?.cell).toBe(current.start);
    expect(current.reached[0]?.g).toBe(0);
    expect(current.reached[0]?.h).toBe(startH);
    expect(current.reached[0]?.f).toBe(startH);
    expect(current.reached[0]?.parent).toBeNull();
    const seen = new Set<string>();
    for (const item of current.reached) {
      const id = key(item.cell);
      expect(seen.has(id)).toBe(false);
      seen.add(id);
      expect(current.grid[item.cell.row]?.[item.cell.column]).toBe("open");
      const weight = current.weights[item.cell.row]?.[item.cell.column];
      expect(weight).toBeGreaterThan(0);
      expect(item.h).toBe(manhattan(item.cell, goal));
      expect(item.f).toBe(item.g + item.h);
      if (item.parent === null) {
        expect(item.cell).toBe(current.start);
        continue;
      }
      expect(item.g).toBeGreaterThan(0);
      expect(manhattan(item.parent, item.cell)).toBe(1);
      const parent = current.reached.find((other) => other.cell === item.parent);
      expect(parent).toBeDefined();
      expect(parent?.g).toBe(item.g - (weight ?? 0));
      expect(current.settled.some((point) => point === item.parent)).toBe(true);
    }
    for (const point of current.settled) expect(seen.has(key(point))).toBe(true);
    for (const item of current.frontier) {
      expect(current.settled.some((point) => point === item.cell)).toBe(false);
      const recorded = current.reached.find((other) => other.cell === item.cell);
      expect(recorded?.g).toBe(item.g);
      expect(recorded?.h).toBe(item.h);
      expect(recorded?.f).toBe(item.f);
      expect(recorded?.parent).toBe(item.parent);
    }
    expect(current.frontier.length + current.settled.length).toBe(current.reached.length);
    for (let cursor = 1; cursor < current.frontier.length; cursor += 1) {
      const previous = current.frontier[cursor - 1];
      const waiting = current.frontier[cursor];
      if (previous === undefined || waiting === undefined) throw new Error("Missing a frontier cell.");
      expect(waiting.f).toBeGreaterThanOrEqual(previous.f);
      if (waiting.f === previous.f) {
        expect(waiting.h).toBeGreaterThanOrEqual(previous.h);
        if (waiting.h === previous.h) {
          const previousIndex = current.reached.findIndex((item) => item.cell === previous.cell);
          const waitingIndex = current.reached.findIndex((item) => item.cell === waiting.cell);
          expect(waitingIndex).toBeGreaterThan(previousIndex);
        }
      }
    }

    if (index === 0) continue;
    const previous = steps[index - 1];
    if (previous === undefined) throw new Error("Missing the previous step.");

    if (current.action === "relax") {
      expect(current.path).toBe(opening.path);
      expect(current.settled).toBe(previous.settled);
      expect(current.cell).not.toBeNull();
      const parent = current.settled[current.settled.length - 1];
      expect(parent).toBeDefined();
      const recorded = current.reached.find((item) => item.cell === current.cell);
      expect(recorded?.parent).toBe(parent);
      expect(recorded?.g).toBe(current.g);
      expect(recorded?.h).toBe(current.h);
      expect(recorded?.f).toBe(current.f);
      expect(current.frontier.some((item) => item.cell === current.cell)).toBe(true);
      continue;
    }

    if (current.action === "settle" || current.action === "found") {
      expect(previous.frontier[0]?.cell).toBe(current.cell);
      expect(current.settled.at(-1)).toBe(current.cell);
      expect(current.frontier.some((item) => item.cell === current.cell)).toBe(false);
      expect(current.reached).toBe(previous.reached);
      if (current.action === "settle") {
        expect(current.path).toBe(opening.path);
        expect(current.cell).not.toEqual(goal);
        expect(index).not.toBe(steps.length - 1);
        continue;
      }
      expect(index).toBe(steps.length - 1);
      expect(current.cell).toBe(current.goal);
      expect(current.h).toBe(0);
      expect(current.f).toBe(current.g);
      expect(current.path[0]).toBe(current.start);
      expect(current.path.at(-1)).toBe(current.goal);
      expectWalk(current);
      expect(current.g).toBe(pathCost(current));
      expect(current.message).toContain(`which costs ${String(current.g)}.`);
      continue;
    }

    expect(current.action).toBe("no-path");
    expect(index).toBe(steps.length - 1);
    expect(previous.action).toBe("settle");
    expect(previous.frontier).toEqual([]);
    expect(current.frontier).toBe(previous.frontier);
    expect(current.settled).toBe(previous.settled);
    expect(current.reached).toBe(previous.reached);
    expect(current.path).toBe(opening.path);
    expect(current.cell).toBeNull();
    expect(current.g).toBeNull();
    expect(current.h).toBeNull();
    expect(current.f).toBeNull();
    expect(current.settled.some((point) => same(point, goal))).toBe(false);
    expect(current.message).toContain("no path");
  }

  const last = steps[steps.length - 1];
  expect(last?.action === "found" || last?.action === "no-path").toBe(true);
}

function expectWalk(found: GridAstarStep): void {
  const path = found.path;
  expect(path.length).toBeGreaterThan(0);
  const seen = new Set<string>();
  let cost = 0;
  for (let index = 0; index < path.length; index += 1) {
    const point = path[index];
    if (point === undefined) throw new Error("Missing a path cell.");
    expect(seen.has(key(point))).toBe(false);
    seen.add(key(point));
    expect(found.settled.some((item) => item === point)).toBe(true);
    expect(found.grid[point.row]?.[point.column]).toBe("open");
    if (index === 0) continue;
    const previous = path[index - 1];
    if (previous === undefined) throw new Error("Missing a path cell.");
    expect(manhattan(previous, point)).toBe(1);
    cost += found.weights[point.row]?.[point.column] ?? 0;
  }
  expect(cost).toBe(found.g);
}

function pathCost(found: GridAstarStep): number {
  let cost = 0;
  for (let index = 1; index < found.path.length; index += 1) {
    const point = found.path[index];
    if (point === undefined) throw new Error("Missing a path cell.");
    cost += found.weights[point.row]?.[point.column] ?? 0;
  }
  return cost;
}

/** Every simple path, so a small grid can check that the settled cost is optimal. */
function minimumCost(
  grid: readonly (readonly GridCell[])[],
  weights: readonly (readonly number[])[],
  start: GridPoint,
  goal: GridPoint,
): number | null {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  let best: number | null = null;
  const seen = new Set<string>([key(start)]);
  const walk = (row: number, column: number, cost: number): void => {
    if (row === goal.row && column === goal.column) {
      best = best === null || cost < best ? cost : best;
      return;
    }
    for (const [stepRow, stepColumn] of [
      [-1, 0],
      [0, 1],
      [1, 0],
      [0, -1],
    ] as const) {
      const nextRow = row + stepRow;
      const nextColumn = column + stepColumn;
      if (nextRow < 0 || nextColumn < 0 || nextRow >= height || nextColumn >= width) continue;
      if (grid[nextRow]?.[nextColumn] !== "open") continue;
      const id = `${nextRow},${nextColumn}`;
      if (seen.has(id)) continue;
      const weight = weights[nextRow]?.[nextColumn];
      if (weight === undefined) throw new Error("Missing a weight.");
      seen.add(id);
      walk(nextRow, nextColumn, cost + weight);
      seen.delete(id);
    }
  };
  walk(start.row, start.column, 0);
  return best;
}

describe("gridAstarSteps", () => {
  it("prefers a longer hop path when its total weight is lower", () => {
    const picture = cells(["...", "..."]);
    const weight = [
      [1, 9, 1],
      [1, 1, 1],
    ];
    const start = at(0, 0);
    const goal = at(0, 2);
    const steps = gridAstarSteps(picture, start, goal, weight);
    const reached = [
      entry(start, 0, 2, null),
      entry(at(0, 1), 9, 1, start),
      entry(at(1, 0), 1, 3, start),
      entry(at(1, 1), 2, 2, at(1, 0)),
      entry(at(1, 2), 3, 1, at(1, 1)),
      entry(goal, 4, 0, at(1, 2)),
    ];

    expect(outline(steps)).toEqual([
      row(
        "insert",
        start,
        0,
        2,
        2,
        [entry(start, 0, 2, null)],
        [],
        reached.slice(0, 1),
        [],
        "Insert (0, 0) with g 0, h 2, and f 2. It is the start. The frontier is (0, 0) at g 0, h 2, f 2, and no cell has been settled yet.",
      ),
      row(
        "settle",
        start,
        0,
        2,
        2,
        [],
        [start],
        reached.slice(0, 1),
        [],
        "Settle (0, 0) with g 0, h 2, and f 2. The frontier is now empty, and the settled cells are (0, 0).",
      ),
      row(
        "relax",
        at(0, 1),
        9,
        1,
        10,
        [entry(at(0, 1), 9, 1, start)],
        [start],
        reached.slice(0, 2),
        [],
        "Relax (0, 1) to g 9, h 1, and f 10 through (0, 0). The frontier is now (0, 1) at g 9, h 1, f 10, and the settled cells are (0, 0).",
      ),
      row(
        "relax",
        at(1, 0),
        1,
        3,
        4,
        [entry(at(1, 0), 1, 3, start), entry(at(0, 1), 9, 1, start)],
        [start],
        reached.slice(0, 3),
        [],
        "Relax (1, 0) to g 1, h 3, and f 4 through (0, 0). The frontier is now (1, 0) at g 1, h 3, f 4, (0, 1) at g 9, h 1, f 10, lowest f first, and the settled cells are (0, 0).",
      ),
      row(
        "settle",
        at(1, 0),
        1,
        3,
        4,
        [entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0)],
        reached.slice(0, 3),
        [],
        "Settle (1, 0) with g 1, h 3, and f 4. The frontier is now (0, 1) at g 9, h 1, f 10, and the settled cells are (0, 0), (1, 0).",
      ),
      row(
        "relax",
        at(1, 1),
        2,
        2,
        4,
        [entry(at(1, 1), 2, 2, at(1, 0)), entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0)],
        reached.slice(0, 4),
        [],
        "Relax (1, 1) to g 2, h 2, and f 4 through (1, 0). The frontier is now (1, 1) at g 2, h 2, f 4, (0, 1) at g 9, h 1, f 10, lowest f first, and the settled cells are (0, 0), (1, 0).",
      ),
      row(
        "settle",
        at(1, 1),
        2,
        2,
        4,
        [entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0), at(1, 1)],
        reached.slice(0, 4),
        [],
        "Settle (1, 1) with g 2, h 2, and f 4. The frontier is now (0, 1) at g 9, h 1, f 10, and the settled cells are (0, 0), (1, 0), (1, 1).",
      ),
      row(
        "relax",
        at(1, 2),
        3,
        1,
        4,
        [entry(at(1, 2), 3, 1, at(1, 1)), entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0), at(1, 1)],
        reached.slice(0, 5),
        [],
        "Relax (1, 2) to g 3, h 1, and f 4 through (1, 1). The frontier is now (1, 2) at g 3, h 1, f 4, (0, 1) at g 9, h 1, f 10, lowest f first, and the settled cells are (0, 0), (1, 0), (1, 1).",
      ),
      row(
        "settle",
        at(1, 2),
        3,
        1,
        4,
        [entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0), at(1, 1), at(1, 2)],
        reached.slice(0, 5),
        [],
        "Settle (1, 2) with g 3, h 1, and f 4. The frontier is now (0, 1) at g 9, h 1, f 10, and the settled cells are (0, 0), (1, 0), (1, 1), (1, 2).",
      ),
      row(
        "relax",
        goal,
        4,
        0,
        4,
        [entry(goal, 4, 0, at(1, 2)), entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0), at(1, 1), at(1, 2)],
        reached,
        [],
        "Relax (0, 2) to g 4, h 0, and f 4 through (1, 2). The frontier is now (0, 2) at g 4, h 0, f 4, (0, 1) at g 9, h 1, f 10, lowest f first, and the settled cells are (0, 0), (1, 0), (1, 1), (1, 2).",
      ),
      row(
        "found",
        goal,
        4,
        0,
        4,
        [entry(at(0, 1), 9, 1, start)],
        [start, at(1, 0), at(1, 1), at(1, 2), goal],
        reached,
        [start, at(1, 0), at(1, 1), at(1, 2), goal],
        "Settle (0, 2) with g 4, h 0, and f 4. It is the goal. The lowest-cost path is (0, 0), (1, 0), (1, 1), (1, 2), (0, 2), which costs 4.",
      ),
    ]);

    const found = steps.at(-1);
    const hops = gridBfsSteps(picture, start, goal).at(-1);
    const dijkstra = gridDijkstraSteps(picture, start, goal, weight).at(-1);
    expect(found?.action).toBe("found");
    expect(found?.g).toBe(4);
    expect(found?.path).toHaveLength(5);
    expect(hops?.path).toEqual([start, at(0, 1), goal]);
    expect((hops?.path.length ?? 0) - 1).toBe(2);
    expect(found?.path.map(pointOf)).not.toEqual(hops?.path.map(pointOf));
    expect(found?.g).toBe(dijkstra?.distance);
    expect(found?.settled.some((point) => same(point, at(0, 1)))).toBe(false);
    expect(found?.frontier.map((item) => pointOf(item.cell))).toEqual([pointOf(at(0, 1))]);
    expect(minimumCost(picture, weight, start, goal)).toBe(4);
    expect(steps[1]?.reached).toBe(steps[0]?.reached);
    expect(steps[3]?.settled).toBe(steps[2]?.settled);
    expect(steps[10]?.cell).toBe(steps[10]?.goal);
    expect(steps[10]?.path[0]).toBe(steps[10]?.start);
    expectSearch(steps, picture, weight, start, goal);
  });

  it("follows the heuristic toward the goal and still yields to a cheaper weighted detour", () => {
    const open = cells(["...", "...", "..."]);
    const start = at(0, 0);
    const goal = at(2, 2);
    const guided = gridAstarSteps(open, start, goal);
    const dijkstra = gridDijkstraSteps(open, start, goal);
    const found = guided.at(-1);
    expect(found?.action).toBe("found");
    expect(found?.g).toBe(4);
    expect(found?.path).toHaveLength(5);
    expect(found?.g).toBe(gridDijkstraSteps(open, start, goal).at(-1)?.distance);
    expect(guided.filter((step) => step.action === "settle" || step.action === "found").length).toBeLessThan(
      dijkstra.filter((step) => step.action === "settle" || step.action === "found").length,
    );
    expect(guided.filter((step) => step.action === "settle" || step.action === "found").map((step) => pointOf(step.cell ?? start))).toEqual([
      pointOf(start),
      pointOf(at(0, 1)),
      pointOf(at(0, 2)),
      pointOf(at(1, 2)),
      pointOf(goal),
    ]);
    expectSearch(guided, open, undefined, start, goal);

    const picture = cells(["...", "..."]);
    const costlyTowardGoal = [
      [1, 9, 1],
      [1, 1, 1],
    ];
    const around = gridAstarSteps(picture, at(0, 0), at(0, 2), costlyTowardGoal);
    expect(around.at(-1)?.g).toBe(4);
    expect(around.at(-1)?.path.map(pointOf)).toEqual([
      pointOf(at(0, 0)),
      pointOf(at(1, 0)),
      pointOf(at(1, 1)),
      pointOf(at(1, 2)),
      pointOf(at(0, 2)),
    ]);
    expect(around.some((step) => step.action === "relax" && same(step.cell ?? start, at(0, 1)) && step.f === 10)).toBe(
      true,
    );
    expect(around.filter((step) => step.action === "settle").some((step) => same(step.cell ?? start, at(0, 1)))).toBe(
      false,
    );
    expectSearch(around, picture, costlyTowardGoal, at(0, 0), at(0, 2));
  });

  it("matches a shortest hop path when every open cell weighs 1", () => {
    const samples: { picture: GridCell[][]; weight?: number[][] }[] = [
      { picture: cells(["...", "..."]) },
      { picture: cells(["...", "..."]), weight: ones(cells(["...", "..."])) },
      { picture: cells(["##.", ".#.", "..."]) },
      { picture: cells([".#", "#."]) },
      { picture: cells(["..#", "###", "..."]) },
      { picture: cells([".", "."]) },
      { picture: cells([".."]) },
      { picture: cells(["..."]) },
    ];

    for (const sample of samples) {
      const height = sample.picture.length;
      const width = sample.picture[0]?.length ?? 0;
      for (let startRow = 0; startRow < height; startRow += 1) {
        for (let startColumn = 0; startColumn < width; startColumn += 1) {
          if (sample.picture[startRow]?.[startColumn] !== "open") continue;
          for (let goalRow = 0; goalRow < height; goalRow += 1) {
            for (let goalColumn = 0; goalColumn < width; goalColumn += 1) {
              if (sample.picture[goalRow]?.[goalColumn] !== "open") continue;
              const start = at(startRow, startColumn);
              const goal = at(goalRow, goalColumn);
              const weighted = gridAstarSteps(sample.picture, start, goal, sample.weight);
              const unweighted = gridBfsSteps(sample.picture, start, goal);
              const astar = weighted.at(-1);
              const breadth = unweighted.at(-1);
              const dijkstra = gridDijkstraSteps(sample.picture, start, goal, sample.weight).at(-1);
              expect(astar?.g ?? null).toBe(dijkstra?.distance ?? null);
              if (astar?.action === "found") {
                expect(astar.g).toBe(astar.path.length - 1);
                expect(astar.path.length).toBe(breadth?.path.length);
                expect(breadth?.action).toBe("found");
              } else {
                expect(astar?.action).toBe("no-path");
                expect(breadth?.action).toBe("no-path");
              }
              expectSearch(weighted, sample.picture, sample.weight, start, goal);
            }
          }
        }
      }
    }

    const right = gridAstarSteps(cells([".."]), at(0, 0), at(0, 1));
    const left = gridAstarSteps(cells([".."]), at(0, 1), at(0, 0));
    const down = gridAstarSteps(cells([".", "."]), at(0, 0), at(1, 0));
    const up = gridAstarSteps(cells([".", "."]), at(1, 0), at(0, 0));
    expect(right.at(-1)?.path.map(pointOf)).toEqual([pointOf(at(0, 0)), pointOf(at(0, 1))]);
    expect(left.at(-1)?.path.map(pointOf)).toEqual([pointOf(at(0, 1)), pointOf(at(0, 0))]);
    expect(down.at(-1)?.path.map(pointOf)).toEqual([pointOf(at(0, 0)), pointOf(at(1, 0))]);
    expect(up.at(-1)?.path.map(pointOf)).toEqual([pointOf(at(1, 0)), pointOf(at(0, 0))]);
    expect(right.at(-1)?.g).toBe(1);
    expect(right.at(-1)?.message).toBe(
      "Settle (0, 1) with g 1, h 0, and f 1. It is the goal. The lowest-cost path is (0, 0), (0, 1), which costs 1.",
    );
    const plain = gridAstarSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    const explicit = gridAstarSteps(cells(["..", ".."]), at(0, 0), at(1, 1), ones(cells(["..", ".."])));
    expect(outline(plain)).toEqual(outline(explicit));
    expect(plain[0]?.weights).toEqual([
      [1, 1],
      [1, 1],
    ]);
    expect(plain[0]?.weights).not.toBe(explicit[0]?.weights);
  });

  it("stops on the start when the start is the goal, even if that cell is heavy", () => {
    const picture = cells(["...", "...", "..."]);
    const corner = gridAstarSteps(picture, at(0, 0), at(0, 0));
    const middle = gridAstarSteps(picture, at(1, 1), at(1, 1), [
      [2, 2, 2],
      [2, 9, 2],
      [2, 2, 2],
    ]);
    const alone = gridAstarSteps(cells(["."]), at(0, 0), at(0, 0), [[4]]);

    expect(outline(corner)).toEqual([
      row(
        "insert",
        at(0, 0),
        0,
        0,
        0,
        [entry(at(0, 0), 0, 0, null)],
        [],
        [entry(at(0, 0), 0, 0, null)],
        [],
        "Insert (0, 0) with g 0, h 0, and f 0. It is the start. The frontier is (0, 0) at g 0, h 0, f 0, and no cell has been settled yet.",
      ),
      row(
        "found",
        at(0, 0),
        0,
        0,
        0,
        [],
        [at(0, 0)],
        [entry(at(0, 0), 0, 0, null)],
        [at(0, 0)],
        "Settle (0, 0) with g 0, h 0, and f 0. It is the goal. The lowest-cost path is (0, 0), which costs 0.",
      ),
    ]);
    expect(corner).toHaveLength(2);
    expect(corner[1]?.start).toBe(corner[1]?.goal);
    expect(corner[1]?.cell).toBe(corner[1]?.start);
    expect(corner[1]?.path[0]).toBe(corner[1]?.start);
    expect(corner.map((current) => current.action)).not.toContain("settle");
    expect(corner.map((current) => current.action)).not.toContain("relax");
    expect(corner.map((current) => current.action)).not.toContain("no-path");

    expect(middle.map((current) => current.action)).toEqual(["insert", "found"]);
    expect(middle[1]?.g).toBe(0);
    expect(middle[1]?.h).toBe(0);
    expect(middle[1]?.path).toEqual([at(1, 1)]);
    expect(middle[1]?.message).toBe(
      "Settle (1, 1) with g 0, h 0, and f 0. It is the goal. The lowest-cost path is (1, 1), which costs 0.",
    );
    expect(alone[1]?.g).toBe(0);
    expect(alone[1]?.weights).toEqual([[4]]);
    expectSearch(corner, picture, undefined, at(0, 0), at(0, 0));
    expectSearch(middle, picture, [
      [2, 2, 2],
      [2, 9, 2],
      [2, 2, 2],
    ], at(1, 1), at(1, 1));
    expectSearch(alone, cells(["."]), [[4]], at(0, 0), at(0, 0));
  });

  it("reports no path when walls block the goal, and settles lower f cells first", () => {
    const diagonal = cells([".#", "#."]);
    const separated = cells(["..#", "###", "..."]);
    const corner = gridAstarSteps(diagonal, at(0, 0), at(1, 1), [
      [1, 5],
      [5, 1],
    ]);
    const region = gridAstarSteps(separated, at(0, 0), at(2, 2));
    const pocket = cells(["..#", ".##", "##."]);
    const pocketWeights = [
      [1, 4, 1],
      [1, 1, 1],
      [9, 1, 1],
    ];
    const blocked = gridAstarSteps(pocket, at(0, 0), at(2, 2), pocketWeights);

    expect(outline(corner)).toEqual([
      row(
        "insert",
        at(0, 0),
        0,
        2,
        2,
        [entry(at(0, 0), 0, 2, null)],
        [],
        [entry(at(0, 0), 0, 2, null)],
        [],
        "Insert (0, 0) with g 0, h 2, and f 2. It is the start. The frontier is (0, 0) at g 0, h 2, f 2, and no cell has been settled yet.",
      ),
      row(
        "settle",
        at(0, 0),
        0,
        2,
        2,
        [],
        [at(0, 0)],
        [entry(at(0, 0), 0, 2, null)],
        [],
        "Settle (0, 0) with g 0, h 2, and f 2. The frontier is now empty, and the settled cells are (0, 0).",
      ),
      row(
        "no-path",
        null,
        null,
        null,
        null,
        [],
        [at(0, 0)],
        [entry(at(0, 0), 0, 2, null)],
        [],
        "The frontier is empty, and (1, 1) was not reached. There is no path. The settled cells are (0, 0).",
      ),
    ]);
    expect(corner[2]?.frontier).toBe(corner[1]?.frontier);
    expect(corner[2]?.settled).toBe(corner[1]?.settled);
    expect(corner[2]?.reached).toBe(corner[1]?.reached);
    expect(corner[2]?.path).toBe(corner[0]?.path);

    expect(region.at(-1)?.action).toBe("no-path");
    expect(region.at(-1)?.settled.map(pointOf)).toEqual([pointOf(at(0, 0)), pointOf(at(0, 1))]);
    expect(region.at(-1)?.path).toEqual([]);

    const relaxes = blocked.filter((current) => current.action === "relax").map((current) => pointOf(current.cell ?? at(-1, -1)));
    const settlements = blocked.filter((current) => current.action === "settle").map((current) => pointOf(current.cell ?? at(-1, -1)));
    expect(relaxes).toEqual([pointOf(at(0, 1)), pointOf(at(1, 0))]);
    expect(settlements).toEqual([pointOf(at(0, 0)), pointOf(at(1, 0)), pointOf(at(0, 1))]);
    expect(blocked.at(-1)?.action).toBe("no-path");
    expect(blocked.at(-1)?.message).toContain("(2, 2) was not reached");
    expect(minimumCost(pocket, pocketWeights, at(0, 0), at(2, 2))).toBeNull();
    expectSearch(corner, diagonal, [
      [1, 5],
      [5, 1],
    ], at(0, 0), at(1, 1));
    expectSearch(region, separated, undefined, at(0, 0), at(2, 2));
    expectSearch(blocked, pocket, pocketWeights, at(0, 0), at(2, 2));
  });

  it("breaks equal f scores by h, then by the order cells were reached", () => {
    const picture = cells(["..", ".."]);
    const start = at(0, 0);
    const goal = at(1, 1);
    const first = gridAstarSteps(picture, start, goal);
    const second = gridAstarSteps(picture, start, goal);
    const reached = [
      entry(start, 0, 2, null),
      entry(at(0, 1), 1, 1, start),
      entry(at(1, 0), 1, 1, start),
      entry(goal, 2, 0, at(0, 1)),
    ];

    expect(outline(first)).toEqual([
      row(
        "insert",
        start,
        0,
        2,
        2,
        [entry(start, 0, 2, null)],
        [],
        reached.slice(0, 1),
        [],
        "Insert (0, 0) with g 0, h 2, and f 2. It is the start. The frontier is (0, 0) at g 0, h 2, f 2, and no cell has been settled yet.",
      ),
      row(
        "settle",
        start,
        0,
        2,
        2,
        [],
        [start],
        reached.slice(0, 1),
        [],
        "Settle (0, 0) with g 0, h 2, and f 2. The frontier is now empty, and the settled cells are (0, 0).",
      ),
      row(
        "relax",
        at(0, 1),
        1,
        1,
        2,
        [entry(at(0, 1), 1, 1, start)],
        [start],
        reached.slice(0, 2),
        [],
        "Relax (0, 1) to g 1, h 1, and f 2 through (0, 0). The frontier is now (0, 1) at g 1, h 1, f 2, and the settled cells are (0, 0).",
      ),
      row(
        "relax",
        at(1, 0),
        1,
        1,
        2,
        [entry(at(0, 1), 1, 1, start), entry(at(1, 0), 1, 1, start)],
        [start],
        reached.slice(0, 3),
        [],
        "Relax (1, 0) to g 1, h 1, and f 2 through (0, 0). The frontier is now (0, 1) at g 1, h 1, f 2, (1, 0) at g 1, h 1, f 2, lowest f first, and the settled cells are (0, 0).",
      ),
      row(
        "settle",
        at(0, 1),
        1,
        1,
        2,
        [entry(at(1, 0), 1, 1, start)],
        [start, at(0, 1)],
        reached.slice(0, 3),
        [],
        "Settle (0, 1) with g 1, h 1, and f 2. The frontier is now (1, 0) at g 1, h 1, f 2, and the settled cells are (0, 0), (0, 1).",
      ),
      row(
        "relax",
        goal,
        2,
        0,
        2,
        [entry(goal, 2, 0, at(0, 1)), entry(at(1, 0), 1, 1, start)],
        [start, at(0, 1)],
        reached,
        [],
        "Relax (1, 1) to g 2, h 0, and f 2 through (0, 1). The frontier is now (1, 1) at g 2, h 0, f 2, (1, 0) at g 1, h 1, f 2, lowest f first, and the settled cells are (0, 0), (0, 1).",
      ),
      row(
        "found",
        goal,
        2,
        0,
        2,
        [entry(at(1, 0), 1, 1, start)],
        [start, at(0, 1), goal],
        reached,
        [start, at(0, 1), goal],
        "Settle (1, 1) with g 2, h 0, and f 2. It is the goal. The lowest-cost path is (0, 0), (0, 1), (1, 1), which costs 2.",
      ),
    ]);

    const goalRelaxes = first.filter((current) => current.action === "relax" && same(current.cell ?? start, goal));
    expect(goalRelaxes).toHaveLength(1);
    expect(goalRelaxes[0]?.reached.find((item) => same(item.cell, goal))?.parent).toEqual(at(0, 1));
    expect(outline(second)).toEqual(outline(first));
    expect(first.at(-1)?.settled.some((point) => same(point, at(1, 0)))).toBe(false);
    expectSearch(first, picture, undefined, start, goal);

    const weighted = [
      [1, 2],
      [2, 1],
    ];
    const tied = gridAstarSteps(picture, start, goal, weighted);
    expect(tied.filter((current) => current.action === "relax").slice(0, 2).map((current) => pointOf(current.cell ?? start))).toEqual([
      pointOf(at(0, 1)),
      pointOf(at(1, 0)),
    ]);
    expect(tied.filter((current) => current.action === "settle" || current.action === "found").map((current) => pointOf(current.cell ?? start))).toEqual([
      pointOf(start),
      pointOf(at(0, 1)),
      pointOf(goal),
    ]);
    expect(tied.at(-1)?.path.map(pointOf)).toEqual([pointOf(start), pointOf(at(0, 1)), pointOf(goal)]);
    expect(tied.at(-1)?.g).toBe(3);
    expect(minimumCost(picture, weighted, start, goal)).toBe(3);
    expectSearch(tied, picture, weighted, start, goal);

    const center = at(1, 1);
    const around = gridAstarSteps(cells(["...", "...", "..."]), center, at(1, 0));
    expect(around.filter((current) => current.action === "relax").slice(0, 4).map((current) => pointOf(current.cell ?? center))).toEqual([
      pointOf(at(0, 1)),
      pointOf(at(1, 2)),
      pointOf(at(2, 1)),
      pointOf(at(1, 0)),
    ]);
    expect(around.filter((current) => current.action === "settle" || current.action === "found").map((current) => pointOf(current.cell ?? center))).toEqual([
      pointOf(center),
      pointOf(at(1, 0)),
    ]);
    expect(around.at(-1)?.path.map(pointOf)).toEqual([pointOf(center), pointOf(at(1, 0))]);
    expect(around.at(-1)?.g).toBe(1);
  });

  it("pays a fractional weight to enter a cell and ignores the start weight", () => {
    const picture = cells(["...", "..."]);
    const weight = [
      [4, 0.5, 0.5],
      [1, 1, 1],
    ];
    const start = at(0, 0);
    const goal = at(0, 2);
    const steps = gridAstarSteps(picture, start, goal, weight);
    const found = steps.at(-1);
    expect(found?.action).toBe("found");
    expect(found?.g).toBe(1);
    expect(found?.path.map(pointOf)).toEqual([pointOf(start), pointOf(at(0, 1)), pointOf(goal)]);
    expect(steps.some((current) => current.action === "relax" && current.g === 0.5)).toBe(true);
    expect(found?.message).toContain("which costs 1.");
    expect(minimumCost(picture, weight, start, goal)).toBe(1);

    const heavyStart = gridAstarSteps(cells([".."]), at(0, 0), at(0, 1), [[9, 4]]);
    const lightStart = gridAstarSteps(cells([".."]), at(0, 0), at(0, 1), [[1, 4]]);
    expect(heavyStart.at(-1)?.g).toBe(4);
    expect(lightStart.at(-1)?.g).toBe(4);
    expect(heavyStart.at(-1)?.path.map(pointOf)).toEqual(lightStart.at(-1)?.path.map(pointOf));

    const costly = [
      [1, 3.5, 1],
      [1, 1, 1],
    ];
    const around = gridAstarSteps(picture, start, goal, costly);
    expect(around.at(-1)?.g).toBe(4);
    expect(around.at(-1)?.path.map(pointOf)).toEqual([
      pointOf(start),
      pointOf(at(1, 0)),
      pointOf(at(1, 1)),
      pointOf(at(1, 2)),
      pointOf(goal),
    ]);
    expect(around.some((current) => current.g === 3.5)).toBe(true);
    expect(minimumCost(picture, costly, start, goal)).toBe(4);
    expectSearch(steps, picture, weight, start, goal);
    expectSearch(around, picture, costly, start, goal);
  });

  it("keeps a lowest cost on small weighted grids, including a wall weight that is never entered", () => {
    const grids: { picture: GridCell[][]; weight: number[][]; start: GridPoint; goal: GridPoint }[] = [
      {
        picture: cells([".#", ".."]),
        weight: [
          [1, 9],
          [2, 3],
        ],
        start: at(0, 0),
        goal: at(1, 1),
      },
      {
        picture: cells(["...", "...", "..."]),
        weight: [
          [1, 4, 1],
          [8, 1, 2],
          [1, 6, 1],
        ],
        start: at(0, 0),
        goal: at(2, 2),
      },
      {
        picture: cells([".#.", "..."]),
        weight: [
          [1, 5, 1],
          [2, 2, 2],
        ],
        start: at(1, 0),
        goal: at(0, 2),
      },
    ];
    for (const sample of grids) {
      const steps = gridAstarSteps(sample.picture, sample.start, sample.goal, sample.weight);
      const found = steps.at(-1);
      const dijkstra = gridDijkstraSteps(sample.picture, sample.start, sample.goal, sample.weight).at(-1);
      expect(found?.action).toBe("found");
      expect(found?.g).toBe(minimumCost(sample.picture, sample.weight, sample.start, sample.goal));
      expect(found?.g).toBe(dijkstra?.distance);
      expect(found?.path.some((point) => sample.picture[point.row]?.[point.column] === "wall")).toBe(false);
      expectSearch(steps, sample.picture, sample.weight, sample.start, sample.goal);
    }

    const walled = gridAstarSteps(cells([".#", ".."]), at(0, 0), at(1, 1), [
      [1, 9],
      [2, 3],
    ]);
    expect(walled.at(-1)?.path.map(pointOf)).toEqual([pointOf(at(0, 0)), pointOf(at(1, 0)), pointOf(at(1, 1))]);
    expect(walled.at(-1)?.g).toBe(5);
    expect(walled.at(-1)?.settled.some((point) => same(point, at(0, 1)))).toBe(false);
  });

  it("does not mutate the grid, the weights, or the cells, and freezes every snapshot", () => {
    const picture = cells(["..", ".."]);
    const weight = [
      [1, 2],
      [3, 4],
    ];
    const top = picture[0];
    const weightTop = weight[0];
    if (top === undefined || weightTop === undefined) throw new Error("Missing a row.");
    const start = { row: 0, column: 0 };
    const goal = { row: 1, column: 1 };
    const steps = gridAstarSteps(picture, start, goal, weight);

    top[0] = "wall";
    top.push("open");
    picture.push(["wall"]);
    weightTop[0] = 9;
    weightTop.push(8);
    weight.push([7, 7]);
    start.row = 5;
    goal.column = 8;

    expect(steps[0]?.grid).toEqual([
      ["open", "open"],
      ["open", "open"],
    ]);
    expect(steps[0]?.weights).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(steps[0]?.grid).not.toBe(picture);
    expect(steps[0]?.weights).not.toBe(weight);
    expect(steps[0]?.grid[0]).not.toBe(top);
    expect(steps[0]?.weights[0]).not.toBe(weightTop);
    expect(steps[0]?.start).toEqual({ row: 0, column: 0 });
    expect(steps[0]?.goal).toEqual({ row: 1, column: 1 });
    expect(steps[0]?.start).not.toBe(start);
    expect(steps[0]?.goal).not.toBe(goal);
    expect(steps.at(-1)?.path.map(pointOf)).toEqual([
      pointOf(at(0, 0)),
      pointOf(at(0, 1)),
      pointOf(at(1, 1)),
    ]);
    expect(steps.at(-1)?.g).toBe(6);
    expect(steps.at(-1)?.message).toBe(
      "Settle (1, 1) with g 6, h 0, and f 6. It is the goal. The lowest-cost path is (0, 0), (0, 1), (1, 1), which costs 6.",
    );

    expect(Object.isFrozen(steps[0]?.grid)).toBe(true);
    expect(Object.isFrozen(steps[0]?.grid[0])).toBe(true);
    expect(Object.isFrozen(steps[0]?.weights)).toBe(true);
    expect(Object.isFrozen(steps[0]?.weights[0])).toBe(true);
    expect(Object.isFrozen(steps[0]?.frontier)).toBe(true);
    expect(Object.isFrozen(steps[0]?.frontier[0])).toBe(true);
    expect(Object.isFrozen(steps[0]?.reached)).toBe(true);
    expect(Object.isFrozen(steps[0]?.reached[0])).toBe(true);
    expect(Object.isFrozen(steps[0]?.settled)).toBe(true);
    expect(Object.isFrozen(steps[0]?.path)).toBe(true);
    expect(Object.isFrozen(steps.at(-1)?.path)).toBe(true);
    expect(() => {
      (steps[0]?.frontier as GridAstarEntry[]).push(entry(at(0, 0), 0, 2, null));
    }).toThrow(TypeError);
    expect(() => {
      const queued = steps[0]?.frontier[0] as { g: number } | undefined;
      if (queued === undefined) throw new Error("Missing a frontier cell.");
      queued.g = 5;
    }).toThrow(TypeError);
    expect(() => {
      (steps[0]?.weights[0] as number[])[0] = 5;
    }).toThrow(TypeError);
    expect(() => {
      (steps[0]?.grid[0] as GridCell[])[0] = "wall";
    }).toThrow(TypeError);
    expect(() => {
      (steps.at(-1)?.path as GridPoint[]).pop();
    }).toThrow(TypeError);

    const frozenGrid = Object.freeze([
      Object.freeze(["open", "open"] as const),
      Object.freeze(["wall", "open"] as const),
    ]);
    const frozenWeights = Object.freeze([Object.freeze([1, 2]), Object.freeze([9, 3])]);
    const frozenSteps = gridAstarSteps(
      frozenGrid,
      Object.freeze({ row: 0, column: 0 }),
      Object.freeze({ row: 1, column: 1 }),
      frozenWeights,
    );
    expect(frozenSteps.at(-1)?.path.map(pointOf)).toEqual([
      pointOf(at(0, 0)),
      pointOf(at(0, 1)),
      pointOf(at(1, 1)),
    ]);
    expect(frozenSteps.at(-1)?.g).toBe(5);
    expect(frozenGrid).toEqual([
      ["open", "open"],
      ["wall", "open"],
    ]);
    expect(frozenWeights).toEqual([
      [1, 2],
      [9, 3],
    ]);
    expectSearch(frozenSteps, frozenGrid, frozenWeights, at(0, 0), at(1, 1));
  });

  it("rejects a broken grid, a bad cell, and a weight that is not positive and finite", () => {
    const open = cells(["..", ".."]);
    const weight = ones(open);
    expect(() => gridAstarSteps([], at(0, 0), at(0, 0))).toThrow(/rectangular/);
    expect(() => gridAstarSteps([[]], at(0, 0), at(0, 0))).toThrow(/rectangular/);
    expect(() => gridAstarSteps([["open"], ["open", "open"]], at(0, 0), at(0, 0))).toThrow(/rectangular/);
    expect(() => gridAstarSteps(null as unknown as readonly (readonly GridCell[])[], at(0, 0), at(0, 0))).toThrow(
      /rectangular/,
    );
    expect(() =>
      gridAstarSteps([["open", "blocked"]] as unknown as readonly (readonly GridCell[])[], at(0, 0), at(0, 0)),
    ).toThrow(/open or wall/);
    expect(() => gridAstarSteps(open, at(-1, 0), at(0, 0))).toThrow(/start cell to be on the grid/);
    expect(() => gridAstarSteps(open, at(0, 0), at(2, 0))).toThrow(/goal cell to be on the grid/);
    expect(() => gridAstarSteps(open, at(0, 1.5), at(0, 0))).toThrow(/integer/);
    expect(() => gridAstarSteps(open, at(Number.NaN, 0), at(0, 0))).toThrow(/integer/);
    expect(() => gridAstarSteps(open, null as unknown as GridPoint, at(0, 0))).toThrow(/point on the grid/);
    expect(() => gridAstarSteps(open, at(0, 0), null as unknown as GridPoint)).toThrow(/point on the grid/);
    expect(() => gridAstarSteps(cells(["#.", ".."]), at(0, 0), at(1, 1))).toThrow(/start cell to be open/);
    expect(() => gridAstarSteps(cells(["..", "#."]), at(0, 0), at(1, 0))).toThrow(/goal cell to be open/);

    expect(() => gridAstarSteps(open, at(0, 0), at(1, 1), [[1, 1]])).toThrow(/same shape/);
    expect(() => gridAstarSteps(open, at(0, 0), at(1, 1), [[1, 1], [1]])).toThrow(/same shape/);
    expect(() => gridAstarSteps(open, at(0, 0), at(1, 1), [])).toThrow(/same shape/);
    expect(() => gridAstarSteps(open, at(0, 0), at(1, 1), null as unknown as number[][])).toThrow(/same shape/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, 0],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, -2],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, -0],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, Number.NaN],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, Number.POSITIVE_INFINITY],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, Number.NEGATIVE_INFINITY],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(open, at(0, 0), at(1, 1), [
        [1, "2"] as unknown as number[],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(cells([".#", ".."]), at(0, 0), at(1, 1), [
        [1, 0],
        [1, 1],
      ]),
    ).toThrow(/positive finite/);
    expect(() =>
      gridAstarSteps(cells(["..."]), at(0, 0), at(0, 2), [[1, Number.MAX_VALUE, Number.MAX_VALUE]]),
    ).toThrow(/cannot represent this cost/);

    const fractional = gridAstarSteps(open, at(0, 0), at(0, 1), [
      [1.5, 2.5],
      [3, 4],
    ]);
    expect(fractional.at(-1)?.g).toBe(2.5);
    const huge = gridAstarSteps(cells([".."]), at(0, 0), at(0, 1), [[1, Number.MAX_VALUE]]);
    expect(huge.at(-1)?.g).toBe(Number.MAX_VALUE);
    expect(() => gridAstarSteps(cells(["."]), at(0, 0), at(0, 0))).not.toThrow();
    expect(() => gridAstarSteps(open, at(0, 0), at(1, 1), weight)).not.toThrow();
  });
});
