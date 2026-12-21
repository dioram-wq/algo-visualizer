import { describe, expect, it } from "vitest";
import { gridDijkstraSteps } from "./algorithms/grid-dijkstra.ts";
import { DEFAULT_WEIGHTED_GRID, parseWeightedGrid } from "./parse-weighted-grid.ts";

describe("parseWeightedGrid", () => {
  it("reads weights, walls, and the start and goal", () => {
    expect(parseWeightedGrid("S 9 G\n1 1 1")).toEqual({
      grid: [
        ["open", "open", "open"],
        ["open", "open", "open"],
      ],
      weights: [
        [1, 9, 1],
        [1, 1, 1],
      ],
      start: { row: 0, column: 0 },
      goal: { row: 0, column: 2 },
    });
    expect(parseWeightedGrid(DEFAULT_WEIGHTED_GRID)).toEqual(parseWeightedGrid("S 9 G\n1 1 1"));
    expect(parseWeightedGrid(" s:2 ,  .\n# g:3 ")).toEqual({
      grid: [
        ["open", "open"],
        ["wall", "open"],
      ],
      weights: [
        [2, 1],
        [1, 3],
      ],
      start: { row: 0, column: 0 },
      goal: { row: 1, column: 1 },
    });
    expect(parseWeightedGrid("S,9,G\n1,1,1")).toEqual(parseWeightedGrid("S 9 G\n1 1 1"));
    expect(parseWeightedGrid("@:4 #\r\n# .")).toEqual({
      grid: [
        ["open", "wall"],
        ["wall", "open"],
      ],
      weights: [
        [4, 1],
        [1, 1],
      ],
      start: { row: 0, column: 0 },
      goal: { row: 0, column: 0 },
    });
    expect(parseWeightedGrid("S .\n. G")).toEqual({
      grid: [
        ["open", "open"],
        ["open", "open"],
      ],
      weights: [
        [1, 1],
        [1, 1],
      ],
      start: { row: 0, column: 0 },
      goal: { row: 1, column: 1 },
    });
    expect(parseWeightedGrid("S 10 G\n1 1 1").weights[0]).toEqual([1, 10, 1]);
  });

  it("rejects a picture that is not one rectangular weighted search", () => {
    expect(() => parseWeightedGrid("")).toThrow(/Enter a weighted grid/);
    expect(() => parseWeightedGrid("   \n")).toThrow(/Enter a weighted grid/);
    expect(() => parseWeightedGrid("S 9 G\n\n1 1 1")).toThrow(/blank row/);
    expect(() => parseWeightedGrid("S 9 G\n1 1")).toThrow(/rectangular/);
    expect(() => parseWeightedGrid("S ? G\n1 1 1")).toThrow(/"\?"/);
    expect(() => parseWeightedGrid("S 0 G\n1 1 1")).toThrow(/"0".*positive integer weight/);
    expect(() => parseWeightedGrid("S 1.5 G\n1 1 1")).toThrow(/"1\.5".*positive integer weight/);
    expect(() => parseWeightedGrid("S -2 G\n1 1 1")).toThrow(/"-2".*positive integer weight/);
    expect(() => parseWeightedGrid("S +4 G\n1 1 1")).toThrow(/"\+4".*positive integer weight/);
    expect(() => parseWeightedGrid("S 01 G\n1 1 1")).toThrow(/"01".*positive integer weight/);
    expect(() => parseWeightedGrid("S:0 1 G\n1 1 1")).toThrow(/"S:0".*positive integer weight/);
    expect(() => parseWeightedGrid("S 1 G:\n1 1 1")).toThrow(/"G:".*positive integer weight/);
    expect(() => parseWeightedGrid("S 1 G:1.5\n1 1 1")).toThrow(/"G:1\.5".*positive integer weight/);
    expect(() => parseWeightedGrid(`S ${"9".repeat(20)} G\n1 1 1`)).toThrow(/positive integer weight/);
    expect(() => parseWeightedGrid("1 1\n. G")).toThrow(/missing a start/);
    expect(() => parseWeightedGrid("S 1\n1 1")).toThrow(/missing a goal/);
    expect(() => parseWeightedGrid("S S\n. G")).toThrow(/more than one start/);
    expect(() => parseWeightedGrid("S @\n. .")).toThrow(/more than one start/);
    expect(() => parseWeightedGrid("S G\nG .")).toThrow(/more than one goal/);
    expect(() => parseWeightedGrid("@ G")).toThrow(/more than one goal/);
  });

  it("leaves the parsed grid unchanged when the search runs", () => {
    const parsed = parseWeightedGrid("S 9 G\n1 # 1");
    const beforeGrid = parsed.grid.map((row) => row.slice());
    const beforeWeights = parsed.weights.map((row) => row.slice());
    const steps = gridDijkstraSteps(parsed.grid, parsed.start, parsed.goal, parsed.weights);
    expect(parsed.grid).toEqual(beforeGrid);
    expect(parsed.weights).toEqual(beforeWeights);
    expect(parsed.start).toEqual({ row: 0, column: 0 });
    expect(parsed.goal).toEqual({ row: 0, column: 2 });
    expect(steps.at(-1)?.action).toBe("found");
    expect(steps.at(-1)?.path.some((point) => point.row === 1 && point.column === 1)).toBe(false);
  });
});
