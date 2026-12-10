import { describe, expect, it } from "vitest";
import { gridDfsSteps, type GridCell, type GridDfsStep, type GridPoint } from "./algorithms/grid-dfs.ts";
import {
  buildGridDfsQuestion,
  checkGridDfsAnswer,
  GRID_DFS_PREDICT_KINDS,
  GRID_DFS_PREDICT_LABELS,
  GRID_DFS_PREDICT_PROMPT,
} from "./grid-dfs-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function cells(rows: readonly string[]): GridCell[][] {
  return rows.map((row) =>
    [...row].map((symbol) => (symbol === "#" ? "wall" : "open")),
  );
}

function at(row: number, column: number): GridPoint {
  return { row, column };
}

function questionAt(steps: readonly GridDfsStep[], index: number): PredictQuestion {
  const question = buildGridDfsQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a grid depth-first search question.");
  return question;
}

describe("buildGridDfsQuestion", () => {
  it("asks whether the next step pops a cell, backtracks, pushes a neighbor, reaches the goal, or finishes with no path", () => {
    const steps = gridDfsSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("visit");
    expect(question.prompt).toBe(GRID_DFS_PREDICT_PROMPT);
    expect(question.correctId).toBe("visit");
    expect(question.options.map((option) => option.id)).toEqual([
      "visit",
      "backtrack",
      "push",
      "found",
      "no-path",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      GRID_DFS_PREDICT_LABELS.visit,
      GRID_DFS_PREDICT_LABELS.backtrack,
      GRID_DFS_PREDICT_LABELS.push,
      GRID_DFS_PREDICT_LABELS.found,
      GRID_DFS_PREDICT_LABELS["no-path"],
    ]);
  });

  it("names a neighbor push after a visit that has an open unseen neighbor", () => {
    const steps = gridDfsSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    expect(steps[1]?.action).toBe("visit");
    expect(steps[1]?.cell).toEqual(at(0, 0));
    expect(steps[2]?.action).toBe("push");
    expect(steps[2]?.cell).toEqual(at(1, 0));
    expect(questionAt(steps, 1).correctId).toBe("push");
  });

  it("names another push while more unseen neighbors remain", () => {
    const steps = gridDfsSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    expect(steps[2]?.action).toBe("push");
    expect(steps[3]?.action).toBe("push");
    expect(steps[3]?.cell).toEqual(at(0, 1));
    expect(questionAt(steps, 2).correctId).toBe("push");
  });

  it("names a pop when the next cell is not the goal", () => {
    const steps = gridDfsSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    const expanded = steps.findIndex(
      (step, index) => index > 0 && step.action === "push" && steps[index + 1]?.action === "visit",
    );
    expect(expanded).toBeGreaterThan(0);
    expect(steps[expanded + 1]?.cell).not.toEqual(at(1, 1));
    expect(questionAt(steps, expanded).correctId).toBe("visit");
  });

  it("names a backtrack when a wall and a seen cell are skipped and the stack still has a cell", () => {
    const steps = gridDfsSteps(cells([".#.", "...", "..."]), at(1, 0), at(2, 2));
    const blocked = steps.findIndex(
      (step, index) => step.action === "visit" && steps[index + 1]?.action === "backtrack",
    );
    expect(blocked).toBeGreaterThan(0);
    expect(steps[blocked]?.cell).toEqual(at(0, 0));
    expect(steps[blocked + 1]?.cell).toEqual(at(1, 1));
    expect(questionAt(steps, blocked).correctId).toBe("backtrack");
  });

  it("names a push when a wall and a seen cell are skipped and an open neighbor remains", () => {
    const steps = gridDfsSteps(cells(["...", ".#."]), at(0, 0), at(1, 2));
    const skipped = steps.findIndex(
      (step, index) =>
        step.action === "visit" &&
        step.cell?.row === 0 &&
        step.cell.column === 1 &&
        steps[index + 1]?.action === "push",
    );
    expect(skipped).toBeGreaterThan(0);
    expect(steps[skipped + 1]?.cell).toEqual(at(0, 2));
    expect(questionAt(steps, skipped).correctId).toBe("push");
  });

  it("names the goal when the next cell popped is the goal", () => {
    const steps = gridDfsSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    const beforeGoal = steps.findIndex(
      (step, index) => step.action !== "found" && steps[index + 1]?.action === "found",
    );
    expect(beforeGoal).toBeGreaterThan(0);
    expect(steps[beforeGoal]?.action).toBe("push");
    expect(steps[beforeGoal + 1]?.cell).toEqual(at(1, 1));
    expect(steps[beforeGoal + 1]?.path.at(-1)).toEqual(at(1, 1));
    expect(questionAt(steps, beforeGoal).correctId).toBe("found");
  });

  it("names the goal when the search backtracks onto it", () => {
    const steps = gridDfsSteps(cells([".#.", "...", "..."]), at(1, 0), at(2, 2));
    const beforeGoal = steps.findIndex(
      (step, index) => step.action !== "found" && steps[index + 1]?.action === "found",
    );
    expect(beforeGoal).toBeGreaterThan(0);
    expect(steps[beforeGoal]?.action).toBe("visit");
    expect(steps[beforeGoal]?.cell).toEqual(at(0, 2));
    expect(steps[beforeGoal + 1]?.action).toBe("found");
    expect(steps[beforeGoal + 1]?.message.startsWith("Backtrack to")).toBe(true);
    expect(steps[beforeGoal + 1]?.cell).toEqual(at(2, 2));
    expect(questionAt(steps, beforeGoal).correctId).toBe("found");
  });

  it("names the goal immediately when the start is the goal", () => {
    const steps = gridDfsSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(steps.map((step) => step.action)).toEqual(["push", "found"]);
    expect(steps[1]?.path).toEqual([at(0, 0)]);
    expect(questionAt(steps, 0).correctId).toBe("found");
    expect(questionAt(steps, 0).options.map((option) => option.id)).toEqual([
      "found",
      "visit",
      "backtrack",
      "push",
      "no-path",
    ]);
  });

  it("names no path when the stack empties before the goal", () => {
    const corner = gridDfsSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    expect(corner.map((step) => step.action)).toEqual(["push", "visit", "no-path"]);
    expect(questionAt(corner, 1).correctId).toBe("no-path");

    const region = gridDfsSteps(cells(["..#", "..#", "##."]), at(1, 0), at(2, 2));
    expect(region.map((step) => step.action)).toEqual([
      "push",
      "visit",
      "push",
      "push",
      "visit",
      "push",
      "visit",
      "backtrack",
      "no-path",
    ]);
    expect(questionAt(region, region.length - 2).correctId).toBe("no-path");
    expect(region.at(-1)?.cell).toBeNull();
    expect(questionAt(region, region.length - 3).correctId).toBe("backtrack");
  });

  it("asks nothing once the trace has finished", () => {
    const found = gridDfsSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(questionAt(found, found.length - 2).correctId).toBe("found");
    expect(buildGridDfsQuestion(found, found.length - 1)).toBeNull();
    expect(buildGridDfsQuestion(found, found.length)).toBeNull();

    const blocked = gridDfsSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    expect(blocked.at(-1)?.action).toBe("no-path");
    expect(buildGridDfsQuestion(blocked, blocked.length - 1)).toBeNull();
    expect(buildGridDfsQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { grid: readonly string[]; start: GridPoint; goal: GridPoint }[] = [
      { grid: ["..", ".."], start: at(0, 0), goal: at(1, 1) },
      { grid: ["...", "...", "..."], start: at(0, 0), goal: at(2, 0) },
      { grid: [".#.", "...", "..."], start: at(1, 0), goal: at(2, 2) },
      { grid: [".#", "#."], start: at(0, 0), goal: at(1, 1) },
      { grid: ["..#", "..#", "##."], start: at(1, 0), goal: at(2, 2) },
      { grid: ["."], start: at(0, 0), goal: at(0, 0) },
      { grid: ["...", "...", "..."], start: at(1, 1), goal: at(1, 1) },
      { grid: ["...", ".#."], start: at(0, 0), goal: at(1, 2) },
      { grid: ["...", "...", "..."], start: at(1, 1), goal: at(1, 0) },
    ];

    for (const sample of samples) {
      const steps = gridDfsSteps(cells(sample.grid), sample.start, sample.goal);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildGridDfsQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...GRID_DFS_PREDICT_KINDS].sort(),
        );
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = gridDfsSteps(cells(["..", ".."]), at(0, 0), at(1, 1));
    const first = buildGridDfsQuestion(steps, 0, createPredictRandom(42));
    const second = buildGridDfsQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildGridDfsQuestion(steps, 0, { next: () => 0 });
    const stay = buildGridDfsQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("visit");
    expect(zeros?.correctId).toBe("visit");
    expect(stay?.correctId).toBe("visit");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "push",
      "found",
      "no-path",
      "backtrack",
      "visit",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "visit",
      "backtrack",
      "push",
      "found",
      "no-path",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = gridDfsSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(() => buildGridDfsQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildGridDfsQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkGridDfsAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = gridDfsSteps(cells([".#.", "...", "..."]), at(1, 0), at(2, 2));
    const pushQuestion = questionAt(
      steps,
      steps.findIndex((step, index) => step.action === "visit" && steps[index + 1]?.action === "push"),
    );
    expect(pushQuestion.correctId).toBe("push");
    expect(checkGridDfsAnswer(pushQuestion, "push")).toBe(true);
    expect(checkGridDfsAnswer(pushQuestion, "visit")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "backtrack")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "found")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "no-path")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "start")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "skip")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "wall")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "enqueue")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "done")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "finish")).toBe(false);
    expect(checkGridDfsAnswer(pushQuestion, "")).toBe(false);

    const backtrack = questionAt(
      steps,
      steps.findIndex((step, index) => step.action === "visit" && steps[index + 1]?.action === "backtrack"),
    );
    expect(backtrack.correctId).toBe("backtrack");
    expect(checkGridDfsAnswer(backtrack, "backtrack")).toBe(true);
    expect(checkGridDfsAnswer(backtrack, "visit")).toBe(false);
    expect(checkGridDfsAnswer(backtrack, "push")).toBe(false);
    expect(checkGridDfsAnswer(backtrack, "found")).toBe(false);
    expect(checkGridDfsAnswer(backtrack, "no-path")).toBe(false);

    const found = gridDfsSteps(cells(["."]), at(0, 0), at(0, 0));
    const goal = questionAt(found, found.length - 2);
    expect(goal.correctId).toBe("found");
    expect(checkGridDfsAnswer(goal, "found")).toBe(true);
    expect(checkGridDfsAnswer(goal, "visit")).toBe(false);
    expect(checkGridDfsAnswer(goal, "backtrack")).toBe(false);
    expect(checkGridDfsAnswer(goal, "push")).toBe(false);
    expect(checkGridDfsAnswer(goal, "no-path")).toBe(false);

    const blocked = gridDfsSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    const miss = questionAt(blocked, blocked.length - 2);
    expect(miss.correctId).toBe("no-path");
    expect(checkGridDfsAnswer(miss, "no-path")).toBe(true);
    expect(checkGridDfsAnswer(miss, "found")).toBe(false);
    expect(checkGridDfsAnswer(miss, "visit")).toBe(false);
    expect(checkGridDfsAnswer(miss, "backtrack")).toBe(false);
    expect(checkGridDfsAnswer(miss, "push")).toBe(false);
  });

  it("rejects every distractor on a path, a backtrack, a blocked goal, and a start that is the goal", () => {
    const samples: { grid: readonly string[]; start: GridPoint; goal: GridPoint }[] = [
      { grid: ["..", ".."], start: at(0, 0), goal: at(1, 1) },
      { grid: [".#.", "...", "..."], start: at(1, 0), goal: at(2, 2) },
      { grid: ["..#", "..#", "##."], start: at(1, 0), goal: at(2, 2) },
      { grid: ["..."], start: at(0, 1), goal: at(0, 1) },
    ];
    for (const sample of samples) {
      const steps = gridDfsSteps(cells(sample.grid), sample.start, sample.goal);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkGridDfsAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkGridDfsAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
