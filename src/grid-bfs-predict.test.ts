import { describe, expect, it } from "vitest";
import { gridBfsSteps, type GridBfsStep, type GridCell, type GridPoint } from "./algorithms/grid-bfs.ts";
import {
  buildGridBfsQuestion,
  checkGridBfsAnswer,
  GRID_BFS_PREDICT_KINDS,
  GRID_BFS_PREDICT_LABELS,
  GRID_BFS_PREDICT_PROMPT,
} from "./grid-bfs-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function cells(rows: readonly string[]): GridCell[][] {
  return rows.map((row) =>
    [...row].map((symbol) => (symbol === "#" ? "wall" : "open")),
  );
}

function at(row: number, column: number): GridPoint {
  return { row, column };
}

function questionAt(steps: readonly GridBfsStep[], index: number): PredictQuestion {
  const question = buildGridBfsQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a grid breadth-first search question.");
  return question;
}

describe("buildGridBfsQuestion", () => {
  it("asks whether the next step dequeues a cell, enqueues a neighbor, reaches the goal, or finishes with no path", () => {
    const steps = gridBfsSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("visit");
    expect(question.prompt).toBe(GRID_BFS_PREDICT_PROMPT);
    expect(question.correctId).toBe("visit");
    expect(question.options.map((option) => option.id)).toEqual([
      "visit",
      "enqueue",
      "found",
      "no-path",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      GRID_BFS_PREDICT_LABELS.visit,
      GRID_BFS_PREDICT_LABELS.enqueue,
      GRID_BFS_PREDICT_LABELS.found,
      GRID_BFS_PREDICT_LABELS["no-path"],
    ]);
  });

  it("names a neighbor enqueue after a visit that has an open unseen neighbor", () => {
    const steps = gridBfsSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    expect(steps[1]?.action).toBe("visit");
    expect(steps[1]?.cell).toEqual(at(0, 0));
    expect(steps[2]?.action).toBe("enqueue");
    expect(steps[2]?.cell).toEqual(at(0, 1));
    expect(questionAt(steps, 1).correctId).toBe("enqueue");
  });

  it("names another enqueue while more unseen neighbors remain", () => {
    const steps = gridBfsSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    expect(steps[2]?.action).toBe("enqueue");
    expect(steps[3]?.action).toBe("enqueue");
    expect(steps[3]?.cell).toEqual(at(1, 0));
    expect(questionAt(steps, 2).correctId).toBe("enqueue");
  });

  it("names a dequeue when the next cell is not the goal", () => {
    const steps = gridBfsSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const expanded = steps.findIndex(
      (step, index) => index > 0 && step.action === "enqueue" && steps[index + 1]?.action === "visit",
    );
    expect(expanded).toBeGreaterThan(0);
    expect(steps[expanded + 1]?.cell).not.toEqual(at(0, 2));
    expect(questionAt(steps, expanded).correctId).toBe("visit");
  });

  it("names another dequeue when a wall and a seen cell are skipped and the queue still has a cell", () => {
    const steps = gridBfsSteps(cells(["...", ".#."]), at(0, 0), at(1, 2));
    expect(steps.map((step) => step.action)).toEqual([
      "enqueue",
      "visit",
      "enqueue",
      "enqueue",
      "visit",
      "enqueue",
      "visit",
      "visit",
      "enqueue",
      "found",
    ]);
    const blocked = steps.findIndex(
      (step, index) => step.action === "visit" && steps[index + 1]?.action === "visit",
    );
    expect(blocked).toBeGreaterThan(0);
    expect(steps[blocked]?.cell).toEqual(at(1, 0));
    expect(questionAt(steps, blocked).correctId).toBe("visit");
  });

  it("names an enqueue when a wall and a seen cell are skipped and an open neighbor remains", () => {
    const steps = gridBfsSteps(cells(["...", ".#."]), at(0, 0), at(1, 2));
    const skipped = steps.findIndex(
      (step, index) =>
        step.action === "visit" && step.cell?.row === 0 && step.cell.column === 1 && steps[index + 1]?.action === "enqueue",
    );
    expect(skipped).toBeGreaterThan(0);
    expect(steps[skipped + 1]?.cell).toEqual(at(0, 2));
    expect(questionAt(steps, skipped).correctId).toBe("enqueue");
  });

  it("names the goal when the next cell dequeued is the goal", () => {
    const steps = gridBfsSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const beforeGoal = steps.findIndex(
      (step, index) => step.action !== "found" && steps[index + 1]?.action === "found",
    );
    expect(beforeGoal).toBeGreaterThan(0);
    expect(steps[beforeGoal + 1]?.cell).toEqual(at(0, 2));
    expect(steps[beforeGoal + 1]?.path.at(-1)).toEqual(at(0, 2));
    expect(questionAt(steps, beforeGoal).correctId).toBe("found");
  });

  it("names the goal immediately when the start is the goal", () => {
    const steps = gridBfsSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(steps.map((step) => step.action)).toEqual(["enqueue", "found"]);
    expect(steps[1]?.path).toEqual([at(0, 0)]);
    expect(questionAt(steps, 0).correctId).toBe("found");
    expect(questionAt(steps, 0).options.map((option) => option.id)).toEqual([
      "found",
      "visit",
      "enqueue",
      "no-path",
    ]);
  });

  it("names no path when the queue empties before the goal", () => {
    const corner = gridBfsSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    expect(corner.map((step) => step.action)).toEqual(["enqueue", "visit", "no-path"]);
    expect(questionAt(corner, 1).correctId).toBe("no-path");

    const region = gridBfsSteps(cells(["..#", "###", "..."]), at(0, 0), at(2, 2));
    expect(region.map((step) => step.action)).toEqual(["enqueue", "visit", "enqueue", "visit", "no-path"]);
    expect(questionAt(region, region.length - 2).correctId).toBe("no-path");
    expect(region.at(-1)?.cell).toBeNull();
  });

  it("asks nothing once the trace has finished", () => {
    const found = gridBfsSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(questionAt(found, found.length - 2).correctId).toBe("found");
    expect(buildGridBfsQuestion(found, found.length - 1)).toBeNull();
    expect(buildGridBfsQuestion(found, found.length)).toBeNull();

    const blocked = gridBfsSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    expect(blocked.at(-1)?.action).toBe("no-path");
    expect(buildGridBfsQuestion(blocked, blocked.length - 1)).toBeNull();
    expect(buildGridBfsQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { grid: readonly string[]; start: GridPoint; goal: GridPoint }[] = [
      { grid: ["...", "..."], start: at(0, 0), goal: at(0, 2) },
      { grid: ["##.", ".#.", "..."], start: at(1, 0), goal: at(0, 2) },
      { grid: [".#", "#."], start: at(0, 0), goal: at(1, 1) },
      { grid: ["..#", "###", "..."], start: at(0, 0), goal: at(2, 2) },
      { grid: ["."], start: at(0, 0), goal: at(0, 0) },
      { grid: ["...", "...", "..."], start: at(1, 1), goal: at(1, 1) },
      { grid: ["...", ".#."], start: at(0, 0), goal: at(1, 2) },
      { grid: ["....", "..#.", ".#..", "...G"], start: at(0, 0), goal: at(3, 3) },
    ];

    for (const sample of samples) {
      const steps = gridBfsSteps(cells(sample.grid), sample.start, sample.goal);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildGridBfsQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...GRID_BFS_PREDICT_KINDS].sort(),
        );
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = gridBfsSteps(cells(["...", "..."]), at(0, 0), at(0, 2));
    const first = buildGridBfsQuestion(steps, 0, createPredictRandom(42));
    const second = buildGridBfsQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildGridBfsQuestion(steps, 0, { next: () => 0 });
    const stay = buildGridBfsQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("visit");
    expect(zeros?.correctId).toBe("visit");
    expect(stay?.correctId).toBe("visit");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "found",
      "no-path",
      "enqueue",
      "visit",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "visit",
      "enqueue",
      "found",
      "no-path",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = gridBfsSteps(cells(["."]), at(0, 0), at(0, 0));
    expect(() => buildGridBfsQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildGridBfsQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkGridBfsAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = gridBfsSteps(cells(["...", ".#."]), at(0, 0), at(1, 2));
    const enqueueQuestion = questionAt(
      steps,
      steps.findIndex((step, index) => step.action === "visit" && steps[index + 1]?.action === "enqueue"),
    );
    expect(enqueueQuestion.correctId).toBe("enqueue");
    expect(checkGridBfsAnswer(enqueueQuestion, "enqueue")).toBe(true);
    expect(checkGridBfsAnswer(enqueueQuestion, "visit")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "found")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "no-path")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "start")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "skip")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "wall")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "done")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "finish")).toBe(false);
    expect(checkGridBfsAnswer(enqueueQuestion, "")).toBe(false);

    const found = gridBfsSteps(cells(["."]), at(0, 0), at(0, 0));
    const goal = questionAt(found, found.length - 2);
    expect(goal.correctId).toBe("found");
    expect(checkGridBfsAnswer(goal, "found")).toBe(true);
    expect(checkGridBfsAnswer(goal, "visit")).toBe(false);
    expect(checkGridBfsAnswer(goal, "enqueue")).toBe(false);
    expect(checkGridBfsAnswer(goal, "no-path")).toBe(false);

    const blocked = gridBfsSteps(cells([".#", "#."]), at(0, 0), at(1, 1));
    const miss = questionAt(blocked, blocked.length - 2);
    expect(miss.correctId).toBe("no-path");
    expect(checkGridBfsAnswer(miss, "no-path")).toBe(true);
    expect(checkGridBfsAnswer(miss, "found")).toBe(false);
    expect(checkGridBfsAnswer(miss, "visit")).toBe(false);
    expect(checkGridBfsAnswer(miss, "enqueue")).toBe(false);
  });

  it("rejects every distractor on a path, a blocked goal, and a start that is the goal", () => {
    const samples: { grid: readonly string[]; start: GridPoint; goal: GridPoint }[] = [
      { grid: ["...", "..."], start: at(0, 0), goal: at(0, 2) },
      { grid: ["...", ".#."], start: at(0, 0), goal: at(1, 2) },
      { grid: ["..#", "###", "..."], start: at(0, 0), goal: at(2, 2) },
      { grid: ["..."], start: at(0, 1), goal: at(0, 1) },
    ];
    for (const sample of samples) {
      const steps = gridBfsSteps(cells(sample.grid), sample.start, sample.goal);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkGridBfsAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkGridBfsAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
