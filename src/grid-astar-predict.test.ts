import { describe, expect, it } from "vitest";
import {
  gridAstarSteps,
  type GridCell,
  type GridAstarStep,
  type GridPoint,
} from "./algorithms/grid-astar.ts";
import {
  buildGridAstarQuestion,
  checkGridAstarAnswer,
  GRID_ASTAR_PREDICT_KINDS,
  GRID_ASTAR_PREDICT_LABELS,
  GRID_ASTAR_PREDICT_PROMPT,
} from "./grid-astar-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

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

function questionAt(steps: readonly GridAstarStep[], index: number): PredictQuestion {
  const question = buildGridAstarQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a weighted grid A* question.");
  return question;
}

describe("buildGridAstarQuestion", () => {
  it("asks whether the next step settles a cell, relaxes a neighbor, reaches the goal, or finishes with no path", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("settle");
    expect(question.prompt).toBe(GRID_ASTAR_PREDICT_PROMPT);
    expect(question.correctId).toBe("settle");
    expect(question.options.map((option) => option.id)).toEqual([
      "settle",
      "relax",
      "found",
      "no-path",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      GRID_ASTAR_PREDICT_LABELS.settle,
      GRID_ASTAR_PREDICT_LABELS.relax,
      GRID_ASTAR_PREDICT_LABELS.found,
      GRID_ASTAR_PREDICT_LABELS["no-path"],
    ]);
  });

  it("names a neighbor relaxation after a settlement that has an open neighbor", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    expect(steps[1]?.action).toBe("settle");
    expect(steps[1]?.cell).toEqual(at(0, 0));
    expect(steps[2]?.action).toBe("relax");
    expect(steps[2]?.cell).toEqual(at(0, 1));
    expect(questionAt(steps, 1).correctId).toBe("relax");
  });

  it("names another relaxation while more cheaper neighbors remain", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    expect(steps[2]?.action).toBe("relax");
    expect(steps[3]?.action).toBe("relax");
    expect(steps[3]?.cell).toEqual(at(1, 0));
    expect(questionAt(steps, 2).correctId).toBe("relax");
  });

  it("names a settlement when the next lowest-f cell is not the goal", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const expanded = steps.findIndex(
      (step, index) => index > 0 && step.action === "relax" && steps[index + 1]?.action === "settle",
    );
    expect(expanded).toBeGreaterThan(0);
    expect(steps[expanded + 1]?.cell).not.toEqual(at(0, 2));
    expect(questionAt(steps, expanded).correctId).toBe("settle");
  });

  it("names another settlement when a wall and a settled cell are skipped and the frontier still has a cell", () => {
    const steps = gridAstarSteps(cells(["..#", ".##", "##."]), at(0, 0), at(2, 2), [
      [1, 4, 1],
      [1, 1, 1],
      [9, 1, 1],
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "insert",
      "settle",
      "relax",
      "relax",
      "settle",
      "settle",
      "no-path",
    ]);
    const blocked = steps.findIndex(
      (step, index) => step.action === "settle" && steps[index + 1]?.action === "settle",
    );
    expect(blocked).toBeGreaterThan(0);
    expect(steps[blocked]?.cell).toEqual(at(1, 0));
    expect(questionAt(steps, blocked).correctId).toBe("settle");
  });

  it("names a relaxation when a wall and a settled cell are skipped and an open neighbor remains", () => {
    const steps = gridAstarSteps(cells([".#.", "..."]), at(0, 0), at(0, 2));
    expect(steps.map((step) => step.action)).toEqual([
      "insert",
      "settle",
      "relax",
      "settle",
      "relax",
      "settle",
      "relax",
      "settle",
      "relax",
      "found",
    ]);
    const skipped = steps.findIndex(
      (step, index) =>
        step.action === "settle" &&
        step.cell?.row === 1 &&
        step.cell.column === 0 &&
        steps[index + 1]?.action === "relax",
    );
    expect(skipped).toBeGreaterThan(0);
    expect(steps[skipped + 1]?.cell).toEqual(at(1, 1));
    expect(questionAt(steps, skipped).correctId).toBe("relax");
  });

  it("names a settlement when a worse path is skipped and a waiting cell is still cheaper", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(1, 1), at(0, 1), [
      [1, 9, 1],
      [1, 1, 1],
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "insert",
      "settle",
      "relax",
      "relax",
      "relax",
      "settle",
      "relax",
      "settle",
      "settle",
      "relax",
      "settle",
      "found",
    ]);
    expect(steps[7]?.action).toBe("settle");
    expect(steps[7]?.cell).toEqual(at(0, 2));
    expect(steps[8]?.action).toBe("settle");
    expect(steps[8]?.cell).toEqual(at(1, 0));
    expect(questionAt(steps, 7).correctId).toBe("settle");
  });

  it("names the goal when a worse path is skipped and the next lowest-f cell is the goal", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(1, 1), at(0, 1), [
      [1, 9, 1],
      [1, 1, 1],
    ]);
    expect(steps[10]?.action).toBe("settle");
    expect(steps[10]?.cell).toEqual(at(0, 0));
    expect(steps[11]?.action).toBe("found");
    expect(steps[11]?.cell).toEqual(at(0, 1));
    expect(questionAt(steps, 10).correctId).toBe("found");
  });

  it("names the goal when the next cell settled is the goal", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const beforeGoal = steps.findIndex(
      (step, index) => step.action !== "found" && steps[index + 1]?.action === "found",
    );
    expect(beforeGoal).toBeGreaterThan(0);
    expect(steps[beforeGoal + 1]?.cell).toEqual(at(0, 2));
    expect(steps[beforeGoal + 1]?.path.at(-1)).toEqual(at(0, 2));
    expect(questionAt(steps, beforeGoal).correctId).toBe("found");
  });

  it("names the goal immediately when the start is the goal", () => {
    const steps = gridAstarSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(steps.map((step) => step.action)).toEqual(["insert", "found"]);
    expect(steps[1]?.path).toEqual([at(0, 0)]);
    expect(questionAt(steps, 0).correctId).toBe("found");
    expect(questionAt(steps, 0).options.map((option) => option.id)).toEqual([
      "found",
      "settle",
      "relax",
      "no-path",
    ]);
  });

  it("names no path when the frontier empties before the goal", () => {
    const corner = gridAstarSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    expect(corner.map((step) => step.action)).toEqual(["insert", "settle", "no-path"]);
    expect(questionAt(corner, 1).correctId).toBe("no-path");

    const region = gridAstarSteps(cells(["..#", "###", "..."]), at(0, 0), at(2, 2));
    expect(region.map((step) => step.action)).toEqual([
      "insert",
      "settle",
      "relax",
      "settle",
      "no-path",
    ]);
    expect(questionAt(region, region.length - 2).correctId).toBe("no-path");
    expect(region.at(-1)?.cell).toBeNull();
  });

  it("asks nothing once the trace has finished", () => {
    const found = gridAstarSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(questionAt(found, found.length - 2).correctId).toBe("found");
    expect(buildGridAstarQuestion(found, found.length - 1)).toBeNull();
    expect(buildGridAstarQuestion(found, found.length)).toBeNull();

    const blocked = gridAstarSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    expect(blocked.at(-1)?.action).toBe("no-path");
    expect(buildGridAstarQuestion(blocked, blocked.length - 1)).toBeNull();
    expect(buildGridAstarQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: {
      grid: readonly string[];
      start: GridPoint;
      goal: GridPoint;
      weights?: readonly (readonly number[])[];
    }[] = [
      { grid: ["...", "..."], start: at(0, 0), goal: at(0, 2) },
      {
        grid: ["...", "..."],
        start: at(0, 0),
        goal: at(0, 2),
        weights: [
          [1, 9, 1],
          [1, 1, 1],
        ],
      },
      { grid: ["##.", ".#.", "..."], start: at(1, 0), goal: at(0, 2) },
      { grid: [".#", "#."], start: at(0, 0), goal: at(1, 1) },
      { grid: ["..#", "###", "..."], start: at(0, 0), goal: at(2, 2) },
      { grid: ["."], start: at(0, 0), goal: at(0, 0) },
      { grid: ["...", "...", "..."], start: at(1, 1), goal: at(1, 1) },
      { grid: ["...", ".#."], start: at(0, 0), goal: at(1, 2) },
      { grid: [".#.", "..."], start: at(0, 0), goal: at(0, 2) },
      {
        grid: ["..", ".."],
        start: at(0, 0),
        goal: at(1, 1),
        weights: [
          [1, 2],
          [2, 1],
        ],
      },
      {
        grid: ["...", "..."],
        start: at(1, 1),
        goal: at(0, 1),
        weights: [
          [1, 9, 1],
          [1, 1, 1],
        ],
      },
      {
        grid: ["..#", ".##", "##."],
        start: at(0, 0),
        goal: at(2, 2),
        weights: [
          [1, 4, 1],
          [1, 1, 1],
          [9, 1, 1],
        ],
      },
    ];

    for (const sample of samples) {
      const steps = gridAstarSteps(cells(sample.grid), sample.start, sample.goal, sample.weights);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildGridAstarQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...GRID_ASTAR_PREDICT_KINDS].sort(),
        );
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = gridAstarSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const first = buildGridAstarQuestion(steps, 0, createPredictRandom(42));
    const second = buildGridAstarQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildGridAstarQuestion(steps, 0, { next: () => 0 });
    const stay = buildGridAstarQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("settle");
    expect(zeros?.correctId).toBe("settle");
    expect(stay?.correctId).toBe("settle");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "found",
      "no-path",
      "relax",
      "settle",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "settle",
      "relax",
      "found",
      "no-path",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = gridAstarSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(() => buildGridAstarQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildGridAstarQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkGridAstarAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = gridAstarSteps(cells(["...", ".#."]), at(0, 0), at(1, 2));
    const relaxQuestion = questionAt(
      steps,
      steps.findIndex((step, index) => step.action === "settle" && steps[index + 1]?.action === "relax"),
    );
    expect(relaxQuestion.correctId).toBe("relax");
    expect(checkGridAstarAnswer(relaxQuestion, "relax")).toBe(true);
    expect(checkGridAstarAnswer(relaxQuestion, "settle")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "found")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "no-path")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "insert")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "start")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "skip")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "wall")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "visit")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "enqueue")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "done")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "finish")).toBe(false);
    expect(checkGridAstarAnswer(relaxQuestion, "")).toBe(false);

    const found = gridAstarSteps(cells(["."]), at(0, 0), at(0, 0));
    const goal = questionAt(found, found.length - 2);
    expect(goal.correctId).toBe("found");
    expect(checkGridAstarAnswer(goal, "found")).toBe(true);
    expect(checkGridAstarAnswer(goal, "settle")).toBe(false);
    expect(checkGridAstarAnswer(goal, "relax")).toBe(false);
    expect(checkGridAstarAnswer(goal, "no-path")).toBe(false);

    const blocked = gridAstarSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    const miss = questionAt(blocked, blocked.length - 2);
    expect(miss.correctId).toBe("no-path");
    expect(checkGridAstarAnswer(miss, "no-path")).toBe(true);
    expect(checkGridAstarAnswer(miss, "found")).toBe(false);
    expect(checkGridAstarAnswer(miss, "settle")).toBe(false);
    expect(checkGridAstarAnswer(miss, "relax")).toBe(false);
  });

  it("rejects every distractor on a path, a blocked goal, and a start that is the goal", () => {
    const samples: {
      grid: readonly string[];
      start: GridPoint;
      goal: GridPoint;
      weights?: readonly (readonly number[])[];
    }[] = [
      { grid: ["...", "..."], start: at(0, 0), goal: at(0, 2) },
      { grid: ["...", ".#."], start: at(0, 0), goal: at(1, 2) },
      { grid: ["..#", "###", "..."], start: at(0, 0), goal: at(2, 2) },
      { grid: ["..."], start: at(0, 1), goal: at(0, 1) },
      {
        grid: ["...", "..."],
        start: at(0, 0),
        goal: at(0, 2),
        weights: [
          [1, 9, 1],
          [1, 1, 1],
        ],
      },
      {
        grid: ["...", "..."],
        start: at(1, 1),
        goal: at(0, 1),
        weights: [
          [1, 9, 1],
          [1, 1, 1],
        ],
      },
    ];
    for (const sample of samples) {
      const steps = gridAstarSteps(cells(sample.grid), sample.start, sample.goal, sample.weights);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkGridAstarAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkGridAstarAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
