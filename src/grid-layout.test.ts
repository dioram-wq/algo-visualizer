import { describe, expect, it } from "vitest";
import { gridAstarSteps } from "./algorithms/grid-astar.ts";
import { gridBfsSteps, type GridBfsStep, type GridPoint } from "./algorithms/grid-bfs.ts";
import { gridDfsSteps, type GridDfsStep } from "./algorithms/grid-dfs.ts";
import { gridDijkstraSteps } from "./algorithms/grid-dijkstra.ts";
import {
  gridAstarFrame,
  gridAstarResultLabel,
  gridBoardLabel,
  gridCellLabel,
  gridDfsFrame,
  gridDijkstraFrame,
  gridDijkstraResultLabel,
  gridFrame,
  gridLegend,
  gridResultLabel,
  GRID_ASTAR_CELL_SIZE,
  GRID_CELL_GAP,
  GRID_CELL_SIZE,
  GRID_WEIGHTED_CELL_SIZE,
  type GridFrame,
} from "./grid-layout.ts";
import { parseGrid } from "./parse-grid.ts";
import { DEFAULT_WEIGHTED_GRID, parseWeightedGrid } from "./parse-weighted-grid.ts";
import { DEFAULT_GRID } from "./grid-view.ts";

function at(row: number, column: number): GridPoint {
  return { row, column };
}

function colors(frame: GridFrame): string[][] {
  return frame.cells.map((row) => row.map((cell) => cell.shade));
}

function distances(frame: GridFrame): (number | null)[][] {
  return frame.cells.map((row) => row.map((cell) => (cell.distance === undefined ? null : cell.distance)));
}

function scores(frame: GridFrame): ({ g: number; h: number; f: number } | null)[][] {
  return frame.cells.map((row) =>
    row.map((cell) => {
      if (cell.g === undefined || cell.g === null || cell.h === undefined || cell.h === null || cell.f === undefined || cell.f === null) {
        return null;
      }
      return { g: cell.g, h: cell.h, f: cell.f };
    }),
  );
}

describe("gridFrame", () => {
  const source = [
    ["open", "open", "open"],
    ["open", "open", "open"],
  ] as const;
  const steps = gridBfsSteps(source, at(0, 0), at(0, 2));

  it("colors the frontier, the visited cells, the current cell, and the shortest path", () => {
    const before = source.map((row) => row.slice());
    const opening = gridFrame(steps[0] as GridBfsStep);
    expect(colors(opening)).toEqual([
      ["current", "open", "open"],
      ["open", "open", "open"],
    ]);
    expect(opening.cells[0]?.[0]).toMatchObject({ start: true, goal: false });
    expect(opening.cells[0]?.[2]).toMatchObject({ start: false, goal: true });
    expect(opening.reached).toBe(false);
    expect(opening.blocked).toBe(false);
    expect(opening.width).toBe(3 * GRID_CELL_SIZE + 2 * GRID_CELL_GAP);
    expect(opening.height).toBe(2 * GRID_CELL_SIZE + GRID_CELL_GAP);
    expect(source).toEqual(before);

    const queued = steps[3];
    if (queued === undefined) throw new Error("missing an enqueue");
    expect(colors(gridFrame(queued))).toEqual([
      ["visited", "frontier", "open"],
      ["current", "open", "open"],
    ]);

    const found = steps.at(-1);
    if (found === undefined) throw new Error("missing the path");
    const frame = gridFrame(found);
    expect(frame.reached).toBe(true);
    expect(frame.blocked).toBe(false);
    expect(colors(frame)).toEqual([
      ["path", "path", "current"],
      ["visited", "frontier", "open"],
    ]);
    expect(frame.cells[0]?.[2]).toMatchObject({ goal: true, shade: "current" });
  });

  it("leaves a blocked goal open and names no current cell", () => {
    const blocked = gridBfsSteps(
      [
        ["open", "wall"],
        ["wall", "open"],
      ],
      at(0, 0),
      at(1, 1),
    );
    const last = blocked.at(-1);
    if (last === undefined) throw new Error("missing the last step");
    expect(last.action).toBe("no-path");
    const frame = gridFrame(last);
    expect(frame.blocked).toBe(true);
    expect(frame.reached).toBe(false);
    expect(colors(frame)).toEqual([
      ["visited", "wall"],
      ["wall", "open"],
    ]);
    expect(frame.cells[1]?.[1]).toMatchObject({ goal: true, shade: "open" });
    expect(frame.width).toBe(2 * GRID_CELL_SIZE + GRID_CELL_GAP);
    expect(frame.height).toBe(2 * GRID_CELL_SIZE + GRID_CELL_GAP);
  });

  it("colors a cell that is both the start and the goal", () => {
    const same = gridBfsSteps([["open"]], at(0, 0), at(0, 0));
    expect(same.map((step) => step.action)).toEqual(["enqueue", "found"]);
    const frame = gridFrame(same[1] as GridBfsStep);
    expect(frame.reached).toBe(true);
    expect(frame.cells).toEqual([[{ row: 0, column: 0, shade: "current", start: true, goal: true }]]);
    expect(frame.width).toBe(GRID_CELL_SIZE);
    expect(frame.height).toBe(GRID_CELL_SIZE);
  });

  it("rejects a step that cannot be drawn", () => {
    const opening = steps[0];
    const found = steps.at(-1);
    if (opening === undefined || found === undefined) throw new Error("missing a step");

    expect(() => gridFrame({ ...opening, path: [at(0, 0)] })).toThrow(/path before the goal/);
    expect(() => gridFrame({ ...found, path: [] })).toThrow(/missing its path/);
    expect(() => gridFrame({ ...opening, cell: null })).toThrow(/missing its cell/);
    expect(() => gridFrame({ ...opening, queue: [at(4, 0)] })).toThrow(/frontier cell is off the grid/);
    expect(() => gridFrame({ ...opening, queue: [at(0, 0), at(0, 0)] })).toThrow(/frontier cell is repeated/);
    expect(() =>
      gridFrame({
        ...opening,
        queue: [at(0, 1)],
        visited: [at(0, 1)],
        cell: at(0, 1),
      }),
    ).toThrow(/frontier and the visited/);
    expect(() => gridFrame({ ...opening, queue: [] })).toThrow(/out of the frontier/);

    const walled = opening.grid.map((row) => row.slice());
    const top = walled[0];
    if (top === undefined) throw new Error("missing a row");
    top[0] = "wall";
    expect(() => gridFrame({ ...opening, grid: walled })).toThrow(/start cell is a wall/);

    expect(() =>
      gridFrame({
        ...opening,
        grid: [
          ["open", "open"],
          ["open"],
        ],
      }),
    ).toThrow(/rectangular/);
    expect(() => gridFrame({ ...opening, goal: at(3, 3) })).toThrow(/goal cell is off the grid/);
  });
});

describe("grid labels", () => {
  it("names the caption and the colored cell", () => {
    expect(gridResultLabel({ action: "enqueue", path: [] })).toBe("enqueued");
    expect(gridResultLabel({ action: "visit", path: [] })).toBe("visited");
    expect(gridResultLabel({ action: "found", path: [at(0, 0)] })).toBe("shortest path, 0 steps");
    expect(gridResultLabel({ action: "found", path: [at(0, 0), at(0, 1)] })).toBe("shortest path, 1 step");
    expect(gridResultLabel({ action: "found", path: [at(0, 0), at(0, 1), at(0, 2)] })).toBe(
      "shortest path, 2 steps",
    );
    expect(gridResultLabel({ action: "no-path", path: [] })).toBe("no path");

    expect(gridCellLabel({ row: 0, column: 2, shade: "wall", start: false, goal: false })).toBe(
      "wall at row 0, column 2",
    );
    expect(gridCellLabel({ row: 1, column: 1, shade: "open", start: false, goal: false })).toBe(
      "open cell at row 1, column 1",
    );
    expect(gridCellLabel({ row: 0, column: 0, shade: "current", start: true, goal: false })).toBe(
      "start at row 0, column 0, current",
    );
    expect(gridCellLabel({ row: 0, column: 2, shade: "frontier", start: false, goal: true })).toBe(
      "goal at row 0, column 2, in the frontier",
    );
    expect(gridCellLabel({ row: 1, column: 0, shade: "visited", start: false, goal: false })).toBe(
      "open cell at row 1, column 0, visited",
    );
    expect(gridCellLabel({ row: 0, column: 0, shade: "path", start: true, goal: false })).toBe(
      "start at row 0, column 0, on the shortest path",
    );
    expect(gridCellLabel({ row: 0, column: 0, shade: "current", start: true, goal: true })).toBe(
      "start and goal at row 0, column 0, current",
    );
  });
});

describe("gridDfsFrame", () => {
  const source = [
    ["open", "open"],
    ["open", "open"],
  ] as const;
  const steps = gridDfsSteps(source, at(0, 0), at(1, 1));

  it("colors the stack, the visited cells, the current cell, and the path the search followed", () => {
    const before = source.map((row) => row.slice());
    const opening = gridDfsFrame(steps[0] as GridDfsStep);
    expect(colors(opening)).toEqual([
      ["current", "open"],
      ["open", "open"],
    ]);
    expect(opening.cells[0]?.[0]).toMatchObject({ start: true, goal: false });
    expect(opening.cells[1]?.[1]).toMatchObject({ start: false, goal: true });
    expect(opening.reached).toBe(false);
    expect(opening.blocked).toBe(false);
    expect(opening.width).toBe(2 * GRID_CELL_SIZE + GRID_CELL_GAP);
    expect(opening.height).toBe(2 * GRID_CELL_SIZE + GRID_CELL_GAP);
    expect(source).toEqual(before);

    const pushed = steps[3];
    if (pushed === undefined) throw new Error("missing a push");
    expect(pushed.action).toBe("push");
    expect(colors(gridDfsFrame(pushed))).toEqual([
      ["visited", "current"],
      ["frontier", "open"],
    ]);

    const found = steps.at(-1);
    if (found === undefined) throw new Error("missing the path");
    const frame = gridDfsFrame(found);
    expect(frame.reached).toBe(true);
    expect(frame.blocked).toBe(false);
    expect(colors(frame)).toEqual([
      ["path", "path"],
      ["frontier", "current"],
    ]);
    expect(frame.cells[1]?.[1]).toMatchObject({ goal: true, shade: "current" });
    expect(frame.cells.flat().some((cell) => cell.shade === "backtrack")).toBe(false);
  });

  it("marks the cell a backtrack returns to, and leaves cells off that path visited", () => {
    const maze = gridDfsSteps(
      [
        ["open", "wall", "open"],
        ["open", "open", "open"],
        ["open", "open", "open"],
      ],
      at(1, 0),
      at(2, 2),
    );
    const back = maze.find((step) => step.action === "backtrack");
    if (back === undefined) throw new Error("missing a backtrack");
    const frame = gridDfsFrame(back);
    expect(frame.reached).toBe(false);
    expect(colors(frame)).toEqual([
      ["visited", "wall", "open"],
      ["visited", "backtrack", "open"],
      ["frontier", "open", "open"],
    ]);
    expect(frame.cells[1]?.[0]).toMatchObject({ start: true, shade: "visited" });
    expect(frame.cells[1]?.[1]).toMatchObject({ shade: "backtrack" });
    expect(frame.cells[2]?.[2]).toMatchObject({ goal: true, shade: "open" });

    const found = maze.at(-1);
    if (found === undefined) throw new Error("missing the path");
    const done = gridDfsFrame(found);
    expect(done.reached).toBe(true);
    expect(colors(done)).toEqual([
      ["visited", "wall", "visited"],
      ["path", "path", "path"],
      ["frontier", "frontier", "current"],
    ]);
    expect(done.cells[2]?.[2]).toMatchObject({ goal: true, shade: "current" });
  });

  it("leaves a blocked goal open and names no current cell", () => {
    const blocked = gridDfsSteps(
      [
        ["open", "wall"],
        ["wall", "open"],
      ],
      at(0, 0),
      at(1, 1),
    );
    const last = blocked.at(-1);
    if (last === undefined) throw new Error("missing the last step");
    expect(last.action).toBe("no-path");
    const frame = gridDfsFrame(last);
    expect(frame.blocked).toBe(true);
    expect(frame.reached).toBe(false);
    expect(colors(frame)).toEqual([
      ["visited", "wall"],
      ["wall", "open"],
    ]);
    expect(frame.cells[1]?.[1]).toMatchObject({ goal: true, shade: "open" });
  });

  it("colors a cell that is both the start and the goal", () => {
    const same = gridDfsSteps([["open"]], at(0, 0), at(0, 0));
    expect(same.map((step) => step.action)).toEqual(["push", "found"]);
    const frame = gridDfsFrame(same[1] as GridDfsStep);
    expect(frame.reached).toBe(true);
    expect(frame.cells).toEqual([[{ row: 0, column: 0, shade: "current", start: true, goal: true }]]);
    expect(frame.width).toBe(GRID_CELL_SIZE);
    expect(frame.height).toBe(GRID_CELL_SIZE);
  });

  it("rejects a step that cannot be drawn", () => {
    const opening = steps[0];
    const found = steps.at(-1);
    const back = gridDfsSteps(
      [
        ["open", "wall", "open"],
        ["open", "open", "open"],
        ["open", "open", "open"],
      ],
      at(1, 0),
      at(2, 2),
    ).find((step) => step.action === "backtrack");
    if (opening === undefined || found === undefined || back === undefined) throw new Error("missing a step");

    expect(() => gridDfsFrame({ ...opening, path: [at(0, 0)] })).toThrow(/path before the goal/);
    expect(() => gridDfsFrame({ ...found, path: [] })).toThrow(/missing its path/);
    expect(() => gridDfsFrame({ ...opening, cell: null })).toThrow(/missing its cell/);
    expect(() => gridDfsFrame({ ...opening, stack: [at(4, 0)] })).toThrow(/stack cell is off the grid/);
    expect(() => gridDfsFrame({ ...opening, stack: [at(0, 0), at(0, 0)] })).toThrow(/stack cell is repeated/);
    expect(() =>
      gridDfsFrame({
        ...opening,
        stack: [at(0, 1)],
        visited: [at(0, 1)],
        cell: at(0, 1),
      }),
    ).toThrow(/stack and in the visited/);
    expect(() => gridDfsFrame({ ...opening, stack: [] })).toThrow(/out of the stack/);
    expect(() => gridDfsFrame({ ...back, visited: back.visited.slice(0, -1) })).toThrow(/popped cell is missing/);

    const walled = opening.grid.map((row) => row.slice());
    const top = walled[0];
    if (top === undefined) throw new Error("missing a row");
    top[0] = "wall";
    expect(() => gridDfsFrame({ ...opening, grid: walled })).toThrow(/start cell is a wall/);

    expect(() =>
      gridDfsFrame({
        ...opening,
        grid: [
          ["open", "open"],
          ["open"],
        ],
      }),
    ).toThrow(/rectangular/);
    expect(() => gridDfsFrame({ ...opening, goal: at(3, 3) })).toThrow(/goal cell is off the grid/);
  });
});

describe("grid depth-first labels", () => {
  it("names the stack, a backtrack, and the path the search followed", () => {
    expect(gridResultLabel({ action: "push", path: [] }, "dfs")).toBe("pushed");
    expect(gridResultLabel({ action: "visit", path: [] }, "dfs")).toBe("visited");
    expect(gridResultLabel({ action: "backtrack", path: [] }, "dfs")).toBe("backtracked");
    expect(gridResultLabel({ action: "found", path: [at(0, 0)] }, "dfs")).toBe("path, 0 steps");
    expect(gridResultLabel({ action: "found", path: [at(0, 0), at(0, 1)] }, "dfs")).toBe("path, 1 step");
    expect(gridResultLabel({ action: "found", path: [at(0, 0), at(0, 1), at(1, 1)] }, "dfs")).toBe(
      "path, 2 steps",
    );
    expect(gridResultLabel({ action: "no-path", path: [] }, "dfs")).toBe("no path");

    expect(gridCellLabel({ row: 0, column: 1, shade: "frontier", start: false, goal: false }, "dfs")).toBe(
      "open cell at row 0, column 1, on the stack",
    );
    expect(gridCellLabel({ row: 1, column: 1, shade: "backtrack", start: false, goal: false }, "dfs")).toBe(
      "open cell at row 1, column 1, backtracked",
    );
    expect(gridCellLabel({ row: 2, column: 2, shade: "path", start: false, goal: true }, "dfs")).toBe(
      "goal at row 2, column 2, on the path",
    );
    expect(gridCellLabel({ row: 0, column: 0, shade: "current", start: true, goal: true }, "dfs")).toBe(
      "start and goal at row 0, column 0, current",
    );

    expect(gridBoardLabel({ blocked: false, reached: false }, "dfs")).toBe("Depth-first search grid");
    expect(gridBoardLabel({ blocked: false, reached: true }, "dfs")).toBe("Depth-first search grid, path");
    expect(gridBoardLabel({ blocked: true, reached: false }, "dfs")).toBe("Depth-first search grid, no path");
    expect(gridBoardLabel({ blocked: false, reached: true })).toBe("Breadth-first search grid, shortest path");

    expect(gridLegend()).toEqual([
      { shade: "wall", text: "wall" },
      { shade: "frontier", text: "frontier" },
      { shade: "visited", text: "visited" },
      { shade: "current", text: "current" },
      { shade: "path", text: "path" },
    ]);
    expect(gridLegend("dfs")).toEqual([
      { shade: "wall", text: "wall" },
      { shade: "frontier", text: "stack" },
      { shade: "visited", text: "visited" },
      { shade: "backtrack", text: "backtracked" },
      { shade: "current", text: "current" },
      { shade: "path", text: "path" },
    ]);
  });
});

describe("default depth-first grid trace", () => {
  it("plays a walled grid through to the path the search followed", () => {
    const parsed = parseGrid(DEFAULT_GRID);
    const trace = gridDfsSteps(parsed.grid, parsed.start, parsed.goal);
    expect(trace.some((step) => step.action === "push")).toBe(true);
    expect(trace.some((step) => step.action === "visit")).toBe(true);
    const last = trace.at(-1);
    expect(last?.action).toBe("found");
    expect(last?.path).toHaveLength(6);
    for (const step of trace) {
      const frame = gridDfsFrame(step);
      expect(frame.cells[0]?.[2]?.shade).toBe("wall");
      expect(frame.cells[1]?.[2]?.shade).toBe("wall");
      expect(frame.cells.flat().filter((cell) => cell.start)).toHaveLength(1);
      expect(frame.cells.flat().filter((cell) => cell.goal)).toHaveLength(1);
      if (step.action === "backtrack") {
        expect(frame.cells.flat().filter((cell) => cell.shade === "backtrack")).toHaveLength(1);
      }
      for (const point of step.stack) {
        const cell = frame.cells[point.row]?.[point.column];
        if (cell?.shade !== "current") expect(cell?.shade).toBe("frontier");
      }
    }
    const found = gridDfsFrame(last as GridDfsStep);
    expect(found.reached).toBe(true);
    expect(found.cells[2]?.[3]).toMatchObject({ shade: "current", goal: true });
    expect(found.cells.flat().filter((cell) => cell.shade === "path")).toHaveLength(5);
    expect(found.cells.flat().some((cell) => cell.shade === "frontier")).toBe(true);
  });
});

describe("default grid trace", () => {
  it("plays a walled grid through to a shortest path", () => {
    const parsed = parseGrid(DEFAULT_GRID);
    const trace = gridBfsSteps(parsed.grid, parsed.start, parsed.goal);
    expect(trace.some((step) => step.action === "enqueue")).toBe(true);
    expect(trace.some((step) => step.action === "visit")).toBe(true);
    const last = trace.at(-1);
    expect(last?.action).toBe("found");
    expect(last?.path).toHaveLength(6);
    for (const step of trace) {
      const frame = gridFrame(step);
      expect(frame.cells[0]?.[2]?.shade).toBe("wall");
      expect(frame.cells[1]?.[2]?.shade).toBe("wall");
      expect(frame.cells.flat().filter((cell) => cell.start)).toHaveLength(1);
      expect(frame.cells.flat().filter((cell) => cell.goal)).toHaveLength(1);
    }
    const found = gridFrame(last as GridBfsStep);
    expect(found.reached).toBe(true);
    expect(found.cells[2]?.[3]).toMatchObject({ shade: "current", goal: true });
    expect(found.cells.flat().filter((cell) => cell.shade === "path")).toHaveLength(5);
  });
});

describe("gridDijkstraFrame", () => {
  const source = [
    ["open", "open", "open"],
    ["open", "open", "open"],
  ] as const;
  const weight = [
    [1, 9, 1],
    [1, 1, 1],
  ];
  const steps = gridDijkstraSteps(source, at(0, 0), at(0, 2), weight);

  it("colors the frontier, the settled cells, the current cell, and the lowest-cost path", () => {
    const before = source.map((row) => row.slice());
    const beforeWeights = weight.map((row) => row.slice());
    const first = steps[0];
    if (first === undefined) throw new Error("missing the first step");
    const opening = gridDijkstraFrame(first);
    expect(colors(opening)).toEqual([
      ["current", "open", "open"],
      ["open", "open", "open"],
    ]);
    expect(opening.cells[0]?.[0]).toMatchObject({ start: true, goal: false, weight: 1, distance: 0 });
    expect(opening.cells[0]?.[1]).toMatchObject({ weight: 9, distance: null, shade: "open" });
    expect(opening.cells[0]?.[2]).toMatchObject({ start: false, goal: true, weight: 1, distance: null });
    expect(opening.reached).toBe(false);
    expect(opening.blocked).toBe(false);
    expect(opening.cellSize).toBe(GRID_WEIGHTED_CELL_SIZE);
    expect(opening.width).toBe(3 * GRID_WEIGHTED_CELL_SIZE + 2 * GRID_CELL_GAP);
    expect(opening.height).toBe(2 * GRID_WEIGHTED_CELL_SIZE + GRID_CELL_GAP);
    expect(source).toEqual(before);
    expect(weight).toEqual(beforeWeights);

    const relaxed = steps.find((step) => step.action === "relax" && step.cell?.row === 1 && step.cell.column === 0);
    if (relaxed === undefined) throw new Error("missing a relaxation");
    expect(colors(gridDijkstraFrame(relaxed))).toEqual([
      ["settled", "frontier", "open"],
      ["current", "open", "open"],
    ]);
    expect(gridDijkstraFrame(relaxed).cells[0]?.[1]).toMatchObject({ shade: "frontier", distance: 9, weight: 9 });
    expect(gridDijkstraFrame(relaxed).cells[1]?.[0]).toMatchObject({ shade: "current", distance: 1, weight: 1 });

    const found = steps.at(-1);
    if (found === undefined) throw new Error("missing the path");
    const frame = gridDijkstraFrame(found);
    expect(frame.reached).toBe(true);
    expect(frame.blocked).toBe(false);
    expect(colors(frame)).toEqual([
      ["path", "frontier", "current"],
      ["path", "path", "path"],
    ]);
    expect(frame.cells[0]?.[1]).toMatchObject({ shade: "frontier", distance: 9, weight: 9 });
    expect(frame.cells[0]?.[2]).toMatchObject({ goal: true, shade: "current", distance: 4, weight: 1 });
    expect(frame.cells[1]?.[1]).toMatchObject({ shade: "path", distance: 2, weight: 1 });
    expect(distances(frame)).toEqual([
      [0, 9, 4],
      [1, 2, 3],
    ]);
  });

  it("draws a fractional weight and distance", () => {
    const fractional = gridDijkstraSteps(source, at(0, 0), at(0, 2), [
      [4, 0.5, 0.5],
      [1, 1, 1],
    ]);
    const half = fractional.find((step) => step.distance === 0.5);
    if (half === undefined) throw new Error("missing a fractional distance");
    const frame = gridDijkstraFrame(half);
    expect(frame.cells[0]?.[1]).toMatchObject({ weight: 0.5, distance: 0.5, shade: "current" });
    expect(gridDijkstraResultLabel(half)).toBe("relaxed, distance 0.5");
  });

  it("leaves a blocked goal open and names no current cell", () => {
    const blocked = gridDijkstraSteps(
      [
        ["open", "wall"],
        ["wall", "open"],
      ],
      at(0, 0),
      at(1, 1),
      [
        [1, 1],
        [1, 1],
      ],
    );
    const last = blocked.at(-1);
    if (last === undefined) throw new Error("missing the last step");
    expect(last.action).toBe("no-path");
    const frame = gridDijkstraFrame(last);
    expect(frame.blocked).toBe(true);
    expect(frame.reached).toBe(false);
    expect(colors(frame)).toEqual([
      ["settled", "wall"],
      ["wall", "open"],
    ]);
    expect(frame.cells[0]?.[0]).toMatchObject({ start: true, shade: "settled", distance: 0, weight: 1 });
    expect(frame.cells[1]?.[1]).toMatchObject({ goal: true, shade: "open", distance: null, weight: 1 });
    expect(frame.cells[0]?.[1]).toMatchObject({ shade: "wall", weight: 1, distance: null });
    expect(frame.width).toBe(2 * GRID_WEIGHTED_CELL_SIZE + GRID_CELL_GAP);
    expect(frame.height).toBe(2 * GRID_WEIGHTED_CELL_SIZE + GRID_CELL_GAP);
  });

  it("colors a cell that is both the start and the goal", () => {
    const same = gridDijkstraSteps([["open"]], at(0, 0), at(0, 0), [[4]]);
    expect(same.map((step) => step.action)).toEqual(["insert", "found"]);
    const done = same[1];
    if (done === undefined) throw new Error("missing the found step");
    const frame = gridDijkstraFrame(done);
    expect(frame.reached).toBe(true);
    expect(frame.cells).toEqual([
      [{ row: 0, column: 0, shade: "current", start: true, goal: true, weight: 4, distance: 0 }],
    ]);
    expect(frame.width).toBe(GRID_WEIGHTED_CELL_SIZE);
    expect(frame.height).toBe(GRID_WEIGHTED_CELL_SIZE);
    expect(gridDijkstraResultLabel(done)).toBe("lowest-cost path, cost 0");
  });

  it("keeps a wall blocked while the search goes around it", () => {
    const walled = gridDijkstraSteps(
      [
        ["open", "wall", "open"],
        ["open", "open", "open"],
      ],
      at(0, 0),
      at(0, 2),
      [
        [1, 1, 1],
        [1, 1, 1],
      ],
    );
    for (const step of walled) {
      const frame = gridDijkstraFrame(step);
      expect(frame.cells[0]?.[1]?.shade).toBe("wall");
      expect(frame.cells[0]?.[1]).toMatchObject({ weight: 1, distance: null, start: false, goal: false });
    }
    const found = walled.at(-1);
    expect(found?.action).toBe("found");
    expect(found?.path.some((point) => point.row === 0 && point.column === 1)).toBe(false);
  });

  it("rejects a step that cannot be drawn", () => {
    const opening = steps[0];
    const found = steps.at(-1);
    const blocked = gridDijkstraSteps(
      [
        ["open", "wall"],
        ["wall", "open"],
      ],
      at(0, 0),
      at(1, 1),
    ).at(-1);
    const queued = opening?.frontier[0];
    if (opening === undefined || found === undefined || blocked === undefined || queued === undefined) {
      throw new Error("missing a step");
    }

    expect(() => gridDijkstraFrame({ ...opening, path: [at(0, 0)] })).toThrow(/path before the goal/);
    expect(() => gridDijkstraFrame({ ...found, path: [] })).toThrow(/missing its path/);
    expect(() => gridDijkstraFrame({ ...opening, cell: null })).toThrow(/missing its cell/);
    expect(() => gridDijkstraFrame({ ...blocked, cell: at(0, 0) })).toThrow(/no-path step names a cell/);
    expect(() => gridDijkstraFrame({ ...blocked, distance: 1 })).toThrow(/no-path step names a distance/);
    expect(() =>
      gridDijkstraFrame({
        ...opening,
        frontier: [{ cell: at(4, 0), distance: 0, parent: null }],
      }),
    ).toThrow(/frontier cell is off the grid/);
    expect(() =>
      gridDijkstraFrame({
        ...opening,
        frontier: [queued, queued],
      }),
    ).toThrow(/frontier cell is repeated/);
    expect(() => gridDijkstraFrame({ ...opening, settled: [at(0, 0)] })).toThrow(/frontier and in the settled/);
    expect(() => gridDijkstraFrame({ ...opening, distance: 3 })).toThrow(/distance does not match/);
    expect(() => gridDijkstraFrame({ ...found, path: [found.start] })).toThrow(/goal off the path/);

    const walled = opening.grid.map((row) => row.slice());
    const top = walled[0];
    if (top === undefined) throw new Error("missing a row");
    top[0] = "wall";
    expect(() => gridDijkstraFrame({ ...opening, grid: walled })).toThrow(/start cell is a wall/);

    expect(() =>
      gridDijkstraFrame({
        ...opening,
        grid: [
          ["open", "open"],
          ["open"],
        ],
      }),
    ).toThrow(/rectangular/);
    expect(() => gridDijkstraFrame({ ...opening, goal: at(3, 3) })).toThrow(/goal cell is off the grid/);
    expect(() => gridDijkstraFrame({ ...opening, weights: [[1, 9]] })).toThrow(/does not match the cell grid/);
    const broken = opening.weights.map((row) => row.slice());
    const brokenTop = broken[0];
    if (brokenTop === undefined) throw new Error("missing a weight row");
    brokenTop[1] = 0;
    expect(() => gridDijkstraFrame({ ...opening, weights: broken })).toThrow(/positive finite/);
    expect(() =>
      gridDijkstraFrame({
        ...opening,
        frontier: [{ ...queued, distance: 4 }],
      }),
    ).toThrow(/frontier distance does not match/);
  });
});

describe("grid Dijkstra labels", () => {
  it("names the distance, the cost, and the settled cell", () => {
    expect(gridDijkstraResultLabel({ action: "insert", distance: 0, path: [] })).toBe("inserted, distance 0");
    expect(gridDijkstraResultLabel({ action: "settle", distance: 1, path: [] })).toBe("settled, distance 1");
    expect(gridDijkstraResultLabel({ action: "relax", distance: 9, path: [] })).toBe("relaxed, distance 9");
    expect(gridDijkstraResultLabel({ action: "relax", distance: 0.5, path: [] })).toBe("relaxed, distance 0.5");
    expect(
      gridDijkstraResultLabel({ action: "found", distance: 4, path: [at(0, 0), at(1, 0), at(0, 2)] }),
    ).toBe("lowest-cost path, cost 4");
    expect(gridDijkstraResultLabel({ action: "no-path", distance: null, path: [] })).toBe("no path");
    expect(() => gridDijkstraResultLabel({ action: "found", distance: 4, path: [] })).toThrow(/missing its path/);
    expect(() => gridDijkstraResultLabel({ action: "insert", distance: null, path: [] })).toThrow(/missing its distance/);
    expect(() => gridDijkstraResultLabel({ action: "no-path", distance: 1, path: [] })).toThrow(/names a distance/);

    expect(
      gridCellLabel(
        { row: 0, column: 1, shade: "open", start: false, goal: false, weight: 9, distance: null },
        "dijkstra",
      ),
    ).toBe("open cell at row 0, column 1, weight 9");
    expect(
      gridCellLabel(
        { row: 0, column: 0, shade: "current", start: true, goal: false, weight: 1, distance: 0 },
        "dijkstra",
      ),
    ).toBe("start at row 0, column 0, weight 1, distance 0, current");
    expect(
      gridCellLabel(
        { row: 0, column: 1, shade: "frontier", start: false, goal: false, weight: 9, distance: 9 },
        "dijkstra",
      ),
    ).toBe("open cell at row 0, column 1, weight 9, distance 9, in the frontier");
    expect(
      gridCellLabel(
        { row: 1, column: 0, shade: "settled", start: false, goal: false, weight: 1, distance: 1 },
        "dijkstra",
      ),
    ).toBe("open cell at row 1, column 0, weight 1, distance 1, settled");
    expect(
      gridCellLabel(
        { row: 1, column: 1, shade: "path", start: false, goal: false, weight: 1, distance: 2 },
        "dijkstra",
      ),
    ).toBe("open cell at row 1, column 1, weight 1, distance 2, on the lowest-cost path");
    expect(
      gridCellLabel(
        { row: 0, column: 2, shade: "current", start: false, goal: true, weight: 1, distance: 4 },
        "dijkstra",
      ),
    ).toBe("goal at row 0, column 2, weight 1, distance 4, current");
    expect(
      gridCellLabel(
        { row: 0, column: 0, shade: "current", start: true, goal: true, weight: 4, distance: 0 },
        "dijkstra",
      ),
    ).toBe("start and goal at row 0, column 0, weight 4, distance 0, current");
    expect(
      gridCellLabel(
        { row: 0, column: 1, shade: "wall", start: false, goal: false, weight: 1, distance: null },
        "dijkstra",
      ),
    ).toBe("wall at row 0, column 1");

    expect(gridBoardLabel({ blocked: false, reached: false }, "dijkstra")).toBe("Dijkstra grid");
    expect(gridBoardLabel({ blocked: false, reached: true }, "dijkstra")).toBe("Dijkstra grid, lowest-cost path");
    expect(gridBoardLabel({ blocked: true, reached: false }, "dijkstra")).toBe("Dijkstra grid, no path");

    expect(gridLegend("dijkstra")).toEqual([
      { shade: "wall", text: "wall" },
      { shade: "frontier", text: "frontier" },
      { shade: "settled", text: "settled" },
      { shade: "current", text: "current" },
      { shade: "path", text: "path" },
    ]);
  });
});

describe("default weighted grid trace", () => {
  it("plays around the heavy cell instead of taking the fewest hops", () => {
    const parsed = parseWeightedGrid(DEFAULT_WEIGHTED_GRID);
    const trace = gridDijkstraSteps(parsed.grid, parsed.start, parsed.goal, parsed.weights);
    const hops = gridBfsSteps(parsed.grid, parsed.start, parsed.goal);
    expect(trace.some((step) => step.action === "insert")).toBe(true);
    expect(trace.some((step) => step.action === "settle")).toBe(true);
    expect(trace.some((step) => step.action === "relax")).toBe(true);
    const last = trace.at(-1);
    const hopLast = hops.at(-1);
    expect(last?.action).toBe("found");
    expect(hopLast?.action).toBe("found");
    expect(last?.path).toHaveLength(5);
    expect(hopLast?.path).toHaveLength(3);
    expect(last?.distance).toBe(4);
    expect(last?.path.some((point) => point.row === 0 && point.column === 1)).toBe(false);
    expect(hopLast?.path.some((point) => point.row === 0 && point.column === 1)).toBe(true);
    for (const step of trace) {
      const frame = gridDijkstraFrame(step);
      expect(frame.cells.flat().filter((cell) => cell.start)).toHaveLength(1);
      expect(frame.cells.flat().filter((cell) => cell.goal)).toHaveLength(1);
      expect(frame.cells[0]?.[1]).toMatchObject({ weight: 9 });
      for (const point of step.frontier) {
        const cell = frame.cells[point.cell.row]?.[point.cell.column];
        if (cell?.shade !== "current") expect(cell?.shade).toBe("frontier");
        expect(cell?.distance).toBe(point.distance);
      }
      for (const point of step.settled) {
        const cell = frame.cells[point.row]?.[point.column];
        if (cell?.shade !== "current" && cell?.shade !== "path") expect(cell?.shade).toBe("settled");
      }
    }
    if (last === undefined) throw new Error("missing the path");
    const found = gridDijkstraFrame(last);
    expect(found.reached).toBe(true);
    expect(found.cells[0]?.[2]).toMatchObject({ shade: "current", goal: true, distance: 4 });
    expect(found.cells.flat().filter((cell) => cell.shade === "path")).toHaveLength(4);
    expect(found.cells[0]?.[1]?.shade).toBe("frontier");
    expect(gridDijkstraResultLabel(last)).toBe("lowest-cost path, cost 4");
  });
});

describe("gridAstarFrame", () => {
  const source = [
    ["open", "open", "open"],
    ["open", "open", "open"],
  ] as const;
  const weight = [
    [1, 9, 1],
    [1, 1, 1],
  ];
  const steps = gridAstarSteps(source, at(0, 0), at(0, 2), weight);

  it("colors the frontier, the settled cells, the current cell, and the lowest-cost path", () => {
    const before = source.map((row) => row.slice());
    const beforeWeights = weight.map((row) => row.slice());
    const first = steps[0];
    if (first === undefined) throw new Error("missing the first step");
    const opening = gridAstarFrame(first);
    expect(colors(opening)).toEqual([
      ["current", "open", "open"],
      ["open", "open", "open"],
    ]);
    expect(opening.cells[0]?.[0]).toMatchObject({ start: true, goal: false, weight: 1, g: 0, h: 2, f: 2 });
    expect(opening.cells[0]?.[1]).toMatchObject({ weight: 9, g: null, h: null, f: null, shade: "open" });
    expect(opening.cells[0]?.[2]).toMatchObject({ start: false, goal: true, weight: 1, g: null, h: null, f: null });
    expect(opening.reached).toBe(false);
    expect(opening.blocked).toBe(false);
    expect(opening.cellSize).toBe(GRID_ASTAR_CELL_SIZE);
    expect(opening.width).toBe(3 * GRID_ASTAR_CELL_SIZE + 2 * GRID_CELL_GAP);
    expect(opening.height).toBe(2 * GRID_ASTAR_CELL_SIZE + GRID_CELL_GAP);
    expect(source).toEqual(before);
    expect(weight).toEqual(beforeWeights);

    const relaxed = steps.find((step) => step.action === "relax" && step.cell?.row === 1 && step.cell.column === 0);
    if (relaxed === undefined) throw new Error("missing a relaxation");
    expect(colors(gridAstarFrame(relaxed))).toEqual([
      ["settled", "frontier", "open"],
      ["current", "open", "open"],
    ]);
    expect(gridAstarFrame(relaxed).cells[0]?.[1]).toMatchObject({
      shade: "frontier",
      g: 9,
      h: 1,
      f: 10,
      weight: 9,
    });
    expect(gridAstarFrame(relaxed).cells[1]?.[0]).toMatchObject({
      shade: "current",
      g: 1,
      h: 3,
      f: 4,
      weight: 1,
    });

    const found = steps.at(-1);
    if (found === undefined) throw new Error("missing the path");
    const frame = gridAstarFrame(found);
    expect(frame.reached).toBe(true);
    expect(frame.blocked).toBe(false);
    expect(colors(frame)).toEqual([
      ["path", "frontier", "current"],
      ["path", "path", "path"],
    ]);
    expect(frame.cells[0]?.[1]).toMatchObject({ shade: "frontier", g: 9, h: 1, f: 10, weight: 9 });
    expect(frame.cells[0]?.[2]).toMatchObject({ goal: true, shade: "current", g: 4, h: 0, f: 4, weight: 1 });
    expect(frame.cells[1]?.[1]).toMatchObject({ shade: "path", g: 2, h: 2, f: 4, weight: 1 });
    expect(scores(frame)).toEqual([
      [
        { g: 0, h: 2, f: 2 },
        { g: 9, h: 1, f: 10 },
        { g: 4, h: 0, f: 4 },
      ],
      [
        { g: 1, h: 3, f: 4 },
        { g: 2, h: 2, f: 4 },
        { g: 3, h: 1, f: 4 },
      ],
    ]);
  });

  it("draws a fractional weight and score", () => {
    const fractional = gridAstarSteps(source, at(0, 0), at(0, 2), [
      [4, 0.5, 0.5],
      [1, 1, 1],
    ]);
    const half = fractional.find((step) => step.g === 0.5);
    if (half === undefined) throw new Error("missing a fractional g");
    const frame = gridAstarFrame(half);
    expect(frame.cells[0]?.[1]).toMatchObject({ weight: 0.5, g: 0.5, h: 1, f: 1.5, shade: "current" });
    expect(gridAstarResultLabel(half)).toBe("relaxed, g 0.5, h 1, f 1.5");
  });

  it("leaves a blocked goal open and names no current cell", () => {
    const blocked = gridAstarSteps(
      [
        ["open", "wall"],
        ["wall", "open"],
      ],
      at(0, 0),
      at(1, 1),
      [
        [1, 1],
        [1, 1],
      ],
    );
    const last = blocked.at(-1);
    if (last === undefined) throw new Error("missing the last step");
    expect(last.action).toBe("no-path");
    const frame = gridAstarFrame(last);
    expect(frame.blocked).toBe(true);
    expect(frame.reached).toBe(false);
    expect(colors(frame)).toEqual([
      ["settled", "wall"],
      ["wall", "open"],
    ]);
    expect(frame.cells[0]?.[0]).toMatchObject({ start: true, shade: "settled", g: 0, h: 2, f: 2, weight: 1 });
    expect(frame.cells[1]?.[1]).toMatchObject({
      goal: true,
      shade: "open",
      g: null,
      h: null,
      f: null,
      weight: 1,
    });
    expect(frame.cells[0]?.[1]).toMatchObject({ shade: "wall", weight: 1, g: null, h: null, f: null });
    expect(frame.width).toBe(2 * GRID_ASTAR_CELL_SIZE + GRID_CELL_GAP);
    expect(frame.height).toBe(2 * GRID_ASTAR_CELL_SIZE + GRID_CELL_GAP);
  });

  it("colors a cell that is both the start and the goal", () => {
    const same = gridAstarSteps([["open"]], at(0, 0), at(0, 0), [[4]]);
    expect(same.map((step) => step.action)).toEqual(["insert", "found"]);
    const done = same[1];
    if (done === undefined) throw new Error("missing the found step");
    const frame = gridAstarFrame(done);
    expect(frame.reached).toBe(true);
    expect(frame.cells).toEqual([
      [{ row: 0, column: 0, shade: "current", start: true, goal: true, weight: 4, g: 0, h: 0, f: 0 }],
    ]);
    expect(frame.width).toBe(GRID_ASTAR_CELL_SIZE);
    expect(frame.height).toBe(GRID_ASTAR_CELL_SIZE);
    expect(gridAstarResultLabel(done)).toBe("lowest-cost path, cost 0");
  });

  it("keeps a wall blocked while the search goes around it", () => {
    const walled = gridAstarSteps(
      [
        ["open", "wall", "open"],
        ["open", "open", "open"],
      ],
      at(0, 0),
      at(0, 2),
      [
        [1, 1, 1],
        [1, 1, 1],
      ],
    );
    for (const step of walled) {
      const frame = gridAstarFrame(step);
      expect(frame.cells[0]?.[1]?.shade).toBe("wall");
      expect(frame.cells[0]?.[1]).toMatchObject({ weight: 1, g: null, h: null, f: null, start: false, goal: false });
    }
    const found = walled.at(-1);
    expect(found?.action).toBe("found");
    expect(found?.path.some((point) => point.row === 0 && point.column === 1)).toBe(false);
  });

  it("rejects a step that cannot be drawn", () => {
    const opening = steps[0];
    const found = steps.at(-1);
    const blocked = gridAstarSteps(
      [
        ["open", "wall"],
        ["wall", "open"],
      ],
      at(0, 0),
      at(1, 1),
    ).at(-1);
    const queued = opening?.frontier[0];
    if (opening === undefined || found === undefined || blocked === undefined || queued === undefined) {
      throw new Error("missing a step");
    }

    expect(() => gridAstarFrame({ ...opening, path: [at(0, 0)] })).toThrow(/path before the goal/);
    expect(() => gridAstarFrame({ ...found, path: [] })).toThrow(/missing its path/);
    expect(() => gridAstarFrame({ ...opening, cell: null })).toThrow(/missing its cell/);
    expect(() => gridAstarFrame({ ...blocked, cell: at(0, 0) })).toThrow(/no-path step names a cell/);
    expect(() => gridAstarFrame({ ...blocked, g: 1 })).toThrow(/no-path step names a g/);
    expect(() => gridAstarFrame({ ...blocked, h: 1 })).toThrow(/no-path step names an h/);
    expect(() => gridAstarFrame({ ...blocked, f: 1 })).toThrow(/no-path step names an f/);
    expect(() =>
      gridAstarFrame({
        ...opening,
        frontier: [{ cell: at(4, 0), g: 0, h: 2, f: 2, parent: null }],
      }),
    ).toThrow(/frontier cell is off the grid/);
    expect(() =>
      gridAstarFrame({
        ...opening,
        frontier: [queued, queued],
      }),
    ).toThrow(/frontier cell is repeated/);
    expect(() => gridAstarFrame({ ...opening, settled: [at(0, 0)] })).toThrow(/frontier and in the settled/);
    expect(() => gridAstarFrame({ ...opening, g: 3, f: 5 })).toThrow(/score does not match/);
    expect(() => gridAstarFrame({ ...opening, f: 9 })).toThrow(/f = g \+ h/);
    expect(() => gridAstarFrame({ ...found, path: [found.start] })).toThrow(/goal off the path/);

    const walled = opening.grid.map((row) => row.slice());
    const top = walled[0];
    if (top === undefined) throw new Error("missing a row");
    top[0] = "wall";
    expect(() => gridAstarFrame({ ...opening, grid: walled })).toThrow(/start cell is a wall/);

    expect(() =>
      gridAstarFrame({
        ...opening,
        grid: [
          ["open", "open"],
          ["open"],
        ],
      }),
    ).toThrow(/rectangular/);
    expect(() => gridAstarFrame({ ...opening, goal: at(3, 3) })).toThrow(/goal cell is off the grid/);
    expect(() => gridAstarFrame({ ...opening, weights: [[1, 9]] })).toThrow(/does not match the cell grid/);
    const broken = opening.weights.map((row) => row.slice());
    const brokenTop = broken[0];
    if (brokenTop === undefined) throw new Error("missing a weight row");
    brokenTop[1] = 0;
    expect(() => gridAstarFrame({ ...opening, weights: broken })).toThrow(/positive finite/);
    expect(() =>
      gridAstarFrame({
        ...opening,
        frontier: [{ ...queued, g: 4, f: 6 }],
      }),
    ).toThrow(/frontier score does not match/);
  });
});

describe("grid A* labels", () => {
  it("names the scores, the cost, and the settled cell", () => {
    expect(gridAstarResultLabel({ action: "insert", g: 0, h: 2, f: 2, path: [] })).toBe(
      "inserted, g 0, h 2, f 2",
    );
    expect(gridAstarResultLabel({ action: "settle", g: 1, h: 3, f: 4, path: [] })).toBe(
      "settled, g 1, h 3, f 4",
    );
    expect(gridAstarResultLabel({ action: "relax", g: 9, h: 1, f: 10, path: [] })).toBe(
      "relaxed, g 9, h 1, f 10",
    );
    expect(gridAstarResultLabel({ action: "relax", g: 0.5, h: 1, f: 1.5, path: [] })).toBe(
      "relaxed, g 0.5, h 1, f 1.5",
    );
    expect(
      gridAstarResultLabel({ action: "found", g: 4, h: 0, f: 4, path: [at(0, 0), at(1, 0), at(0, 2)] }),
    ).toBe("lowest-cost path, cost 4");
    expect(gridAstarResultLabel({ action: "no-path", g: null, h: null, f: null, path: [] })).toBe("no path");
    expect(() => gridAstarResultLabel({ action: "found", g: 4, h: 0, f: 4, path: [] })).toThrow(/missing its path/);
    expect(() => gridAstarResultLabel({ action: "insert", g: null, h: 2, f: 2, path: [] })).toThrow(/missing its g/);
    expect(() => gridAstarResultLabel({ action: "insert", g: 0, h: null, f: 2, path: [] })).toThrow(/missing its h/);
    expect(() => gridAstarResultLabel({ action: "insert", g: 0, h: 2, f: null, path: [] })).toThrow(/missing its f/);
    expect(() => gridAstarResultLabel({ action: "insert", g: 0, h: 2, f: 9, path: [] })).toThrow(/f = g \+ h/);
    expect(() => gridAstarResultLabel({ action: "no-path", g: 1, h: null, f: null, path: [] })).toThrow(/names a g/);
    expect(() => gridAstarResultLabel({ action: "no-path", g: null, h: 1, f: null, path: [] })).toThrow(/names an h/);
    expect(() => gridAstarResultLabel({ action: "no-path", g: null, h: null, f: 1, path: [] })).toThrow(/names an f/);

    expect(
      gridCellLabel(
        { row: 0, column: 1, shade: "open", start: false, goal: false, weight: 9, g: null, h: null, f: null },
        "astar",
      ),
    ).toBe("open cell at row 0, column 1, weight 9");
    expect(
      gridCellLabel(
        { row: 0, column: 0, shade: "current", start: true, goal: false, weight: 1, g: 0, h: 2, f: 2 },
        "astar",
      ),
    ).toBe("start at row 0, column 0, weight 1, g 0, h 2, f 2, current");
    expect(
      gridCellLabel(
        { row: 0, column: 1, shade: "frontier", start: false, goal: false, weight: 9, g: 9, h: 1, f: 10 },
        "astar",
      ),
    ).toBe("open cell at row 0, column 1, weight 9, g 9, h 1, f 10, in the frontier");
    expect(
      gridCellLabel(
        { row: 1, column: 0, shade: "settled", start: false, goal: false, weight: 1, g: 1, h: 3, f: 4 },
        "astar",
      ),
    ).toBe("open cell at row 1, column 0, weight 1, g 1, h 3, f 4, settled");
    expect(
      gridCellLabel(
        { row: 1, column: 1, shade: "path", start: false, goal: false, weight: 1, g: 2, h: 2, f: 4 },
        "astar",
      ),
    ).toBe("open cell at row 1, column 1, weight 1, g 2, h 2, f 4, on the lowest-cost path");
    expect(
      gridCellLabel(
        { row: 0, column: 2, shade: "current", start: false, goal: true, weight: 1, g: 4, h: 0, f: 4 },
        "astar",
      ),
    ).toBe("goal at row 0, column 2, weight 1, g 4, h 0, f 4, current");
    expect(
      gridCellLabel(
        { row: 0, column: 0, shade: "current", start: true, goal: true, weight: 4, g: 0, h: 0, f: 0 },
        "astar",
      ),
    ).toBe("start and goal at row 0, column 0, weight 4, g 0, h 0, f 0, current");
    expect(
      gridCellLabel(
        { row: 0, column: 1, shade: "wall", start: false, goal: false, weight: 1, g: null, h: null, f: null },
        "astar",
      ),
    ).toBe("wall at row 0, column 1");

    expect(gridBoardLabel({ blocked: false, reached: false }, "astar")).toBe("A* grid");
    expect(gridBoardLabel({ blocked: false, reached: true }, "astar")).toBe("A* grid, lowest-cost path");
    expect(gridBoardLabel({ blocked: true, reached: false }, "astar")).toBe("A* grid, no path");

    expect(gridLegend("astar")).toEqual([
      { shade: "wall", text: "wall" },
      { shade: "frontier", text: "frontier" },
      { shade: "settled", text: "settled" },
      { shade: "current", text: "current" },
      { shade: "path", text: "path" },
    ]);
  });
});

describe("default weighted A* grid trace", () => {
  it("plays around the heavy cell instead of taking the fewest hops", () => {
    const parsed = parseWeightedGrid(DEFAULT_WEIGHTED_GRID);
    const trace = gridAstarSteps(parsed.grid, parsed.start, parsed.goal, parsed.weights);
    const hops = gridBfsSteps(parsed.grid, parsed.start, parsed.goal);
    expect(trace.some((step) => step.action === "insert")).toBe(true);
    expect(trace.some((step) => step.action === "settle")).toBe(true);
    expect(trace.some((step) => step.action === "relax")).toBe(true);
    const last = trace.at(-1);
    const hopLast = hops.at(-1);
    expect(last?.action).toBe("found");
    expect(hopLast?.action).toBe("found");
    expect(last?.path).toHaveLength(5);
    expect(hopLast?.path).toHaveLength(3);
    expect(last?.g).toBe(4);
    expect(last?.h).toBe(0);
    expect(last?.f).toBe(4);
    expect(last?.path.some((point) => point.row === 0 && point.column === 1)).toBe(false);
    expect(hopLast?.path.some((point) => point.row === 0 && point.column === 1)).toBe(true);
    for (const step of trace) {
      const frame = gridAstarFrame(step);
      expect(frame.cells.flat().filter((cell) => cell.start)).toHaveLength(1);
      expect(frame.cells.flat().filter((cell) => cell.goal)).toHaveLength(1);
      expect(frame.cells[0]?.[1]).toMatchObject({ weight: 9 });
      for (const point of step.frontier) {
        const cell = frame.cells[point.cell.row]?.[point.cell.column];
        if (cell?.shade !== "current") expect(cell?.shade).toBe("frontier");
        expect(cell?.g).toBe(point.g);
        expect(cell?.h).toBe(point.h);
        expect(cell?.f).toBe(point.f);
      }
      for (const point of step.settled) {
        const cell = frame.cells[point.row]?.[point.column];
        if (cell?.shade !== "current" && cell?.shade !== "path") expect(cell?.shade).toBe("settled");
      }
    }
    if (last === undefined) throw new Error("missing the path");
    const found = gridAstarFrame(last);
    expect(found.reached).toBe(true);
    expect(found.cells[0]?.[2]).toMatchObject({ shade: "current", goal: true, g: 4, h: 0, f: 4 });
    expect(found.cells.flat().filter((cell) => cell.shade === "path")).toHaveLength(4);
    expect(found.cells[0]?.[1]?.shade).toBe("frontier");
    expect(gridAstarResultLabel(last)).toBe("lowest-cost path, cost 4");
  });
});
