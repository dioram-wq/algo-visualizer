import { describe, expect, it } from "vitest";
import { insertionSortSteps, type InsertionSortStep } from "./algorithms/insertion-sort.ts";
import {
  buildInsertionSortQuestion,
  checkInsertionSortAnswer,
  INSERTION_SORT_PREDICT_KINDS,
  INSERTION_SORT_PREDICT_LABELS,
  INSERTION_SORT_PREDICT_PROMPT,
} from "./insertion-sort-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function questionAt(steps: readonly InsertionSortStep[], index: number): PredictQuestion {
  const question = buildInsertionSortQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected an insertion sort question.");
  return question;
}

describe("buildInsertionSortQuestion", () => {
  it("asks whether the next step compares, swaps, or finishes", () => {
    const steps = insertionSortSteps([3, 1, 2]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("compare");
    expect(question.prompt).toBe(INSERTION_SORT_PREDICT_PROMPT);
    expect(question.correctId).toBe("compare");
    expect(question.options.map((option) => option.id)).toEqual(["compare", "swap", "done"]);
    expect(question.options.map((option) => option.label)).toEqual([
      INSERTION_SORT_PREDICT_LABELS.compare,
      INSERTION_SORT_PREDICT_LABELS.swap,
      INSERTION_SORT_PREDICT_LABELS.done,
    ]);
  });

  it("names a swap after an out-of-order comparison", () => {
    const steps = insertionSortSteps([3, 1, 2]);
    expect(steps[1]?.action).toBe("compare");
    expect(steps[1]?.outOfOrder).toBe(true);
    expect(questionAt(steps, 1).correctId).toBe("swap");
  });

  it("names another comparison when the pair is already in order", () => {
    const steps = insertionSortSteps([1, 2, 3, 4]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "compare",
      "compare",
      "compare",
      "done",
    ]);
    expect(questionAt(steps, 1).correctId).toBe("compare");
    expect(steps.some((step) => step.action === "swap")).toBe(false);
  });

  it("names finish on the step before the sorted array", () => {
    const steps = insertionSortSteps([2, 2]);
    const beforeDone = steps.length - 2;
    expect(steps[beforeDone + 1]?.action).toBe("done");
    expect(questionAt(steps, beforeDone).correctId).toBe("done");
  });

  it("asks nothing on the last step, past the end, an empty array, or a single value", () => {
    const steps = insertionSortSteps([3, 1, 2]);
    expect(buildInsertionSortQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildInsertionSortQuestion(steps, steps.length)).toBeNull();
    expect(buildInsertionSortQuestion(insertionSortSteps([]), 0)).toBeNull();
    expect(buildInsertionSortQuestion(insertionSortSteps([7]), 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples = [
      [],
      [7],
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
      [5, 2, 4, 6, 1, 3],
      [0, -2, -2, 4, 1],
      [1.5, -0.5, 1.5],
    ];

    for (const input of samples) {
      const steps = insertionSortSteps(input);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildInsertionSortQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...INSERTION_SORT_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = insertionSortSteps([3, 1]);
    const first = buildInsertionSortQuestion(steps, 0, createPredictRandom(42));
    const second = buildInsertionSortQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildInsertionSortQuestion(steps, 0, { next: () => 0 });
    const stay = buildInsertionSortQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("compare");
    expect(zeros?.correctId).toBe("compare");
    expect(stay?.correctId).toBe("compare");
    expect(zeros?.options.map((option) => option.id)).toEqual(["done", "swap", "compare"]);
    expect(stay?.options.map((option) => option.id)).toEqual(["compare", "swap", "done"]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = insertionSortSteps([3, 1]);
    expect(() => buildInsertionSortQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildInsertionSortQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkInsertionSortAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = insertionSortSteps([3, 1, 2]);
    const swapQuestion = questionAt(steps, 1);
    expect(swapQuestion.correctId).toBe("swap");
    expect(checkInsertionSortAnswer(swapQuestion, "swap")).toBe(true);
    expect(checkInsertionSortAnswer(swapQuestion, "compare")).toBe(false);
    expect(checkInsertionSortAnswer(swapQuestion, "done")).toBe(false);
    expect(checkInsertionSortAnswer(swapQuestion, "start")).toBe(false);
    expect(checkInsertionSortAnswer(swapQuestion, "shift")).toBe(false);
    expect(checkInsertionSortAnswer(swapQuestion, "insert")).toBe(false);
    expect(checkInsertionSortAnswer(swapQuestion, "")).toBe(false);

    const finish = questionAt(steps, steps.length - 2);
    expect(finish.correctId).toBe("done");
    expect(checkInsertionSortAnswer(finish, "done")).toBe(true);
    expect(checkInsertionSortAnswer(finish, "swap")).toBe(false);
    expect(checkInsertionSortAnswer(finish, "compare")).toBe(false);
  });

  it("rejects every distractor on a sorted array, a reversal, and equal values", () => {
    const samples = [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
    ];
    for (const input of samples) {
      const steps = insertionSortSteps(input);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkInsertionSortAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkInsertionSortAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
