import { describe, expect, it } from "vitest";
import { quickSortSteps, type QuickSortStep } from "./algorithms/quicksort.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  buildQuickSortQuestion,
  checkQuickSortAnswer,
  QUICKSORT_PREDICT_KINDS,
  QUICKSORT_PREDICT_LABELS,
  QUICKSORT_PREDICT_PROMPT,
} from "./quicksort-predict.ts";

function questionAt(steps: readonly QuickSortStep[], index: number): PredictQuestion {
  const question = buildQuickSortQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a quicksort question.");
  return question;
}

describe("buildQuickSortQuestion", () => {
  it("asks whether the next step chooses a pivot, compares, swaps, places it, or finishes", () => {
    const steps = quickSortSteps([3, 1, 2]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("pivot");
    expect(question.prompt).toBe(QUICKSORT_PREDICT_PROMPT);
    expect(question.correctId).toBe("pivot");
    expect(question.options.map((option) => option.id)).toEqual([
      "pivot",
      "compare",
      "swap",
      "place",
      "done",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      QUICKSORT_PREDICT_LABELS.pivot,
      QUICKSORT_PREDICT_LABELS.compare,
      QUICKSORT_PREDICT_LABELS.swap,
      QUICKSORT_PREDICT_LABELS.place,
      QUICKSORT_PREDICT_LABELS.done,
    ]);
  });

  it("names a comparison after the pivot is chosen", () => {
    const steps = quickSortSteps([3, 1, 2]);
    expect(steps[1]?.action).toBe("pivot");
    expect(questionAt(steps, 1).correctId).toBe("compare");
  });

  it("names a swap after a value that belongs on the left is out of its slot", () => {
    const steps = quickSortSteps([3, 1, 2]);
    const compare = steps.findIndex(
      (step) => step.action === "compare" && step.lessOrEqual === true,
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.action).toBe("swap");
    expect(questionAt(steps, compare).correctId).toBe("swap");
  });

  it("names another comparison when the scanned value stays on the right", () => {
    const steps = quickSortSteps([3, 1, 2]);
    const compare = steps.findIndex(
      (step) => step.action === "compare" && step.lessOrEqual === false,
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.action).toBe("compare");
    expect(questionAt(steps, compare).correctId).toBe("compare");
  });

  it("names place when an equal value is already in the next open slot", () => {
    const steps = quickSortSteps([2, 2]);
    expect(steps.map((step) => step.action)).toEqual(["start", "pivot", "compare", "place", "done"]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    const compare = steps.findIndex((step) => step.action === "compare");
    expect(steps[compare]?.lessOrEqual).toBe(true);
    expect(questionAt(steps, compare).correctId).toBe("place");
  });

  it("names another pivot when a side of a placed pivot still needs partitioning", () => {
    const steps = quickSortSteps([3, 2, 1]);
    const place = steps.findIndex((step) => step.action === "place");
    expect(place).toBeGreaterThan(0);
    expect(steps[place + 1]?.action).toBe("pivot");
    expect(questionAt(steps, place).correctId).toBe("pivot");
  });

  it("names finish on the step before the sorted array", () => {
    const steps = quickSortSteps([3, 1, 2]);
    const beforeDone = steps.length - 2;
    expect(steps[beforeDone]?.action).toBe("place");
    expect(steps[beforeDone + 1]?.action).toBe("done");
    expect(questionAt(steps, beforeDone).correctId).toBe("done");
  });

  it("asks nothing on the last step, past the end, an empty array, or a single value", () => {
    const steps = quickSortSteps([3, 1, 2]);
    expect(buildQuickSortQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildQuickSortQuestion(steps, steps.length)).toBeNull();
    expect(buildQuickSortQuestion(quickSortSteps([]), 0)).toBeNull();
    expect(buildQuickSortQuestion(quickSortSteps([7]), 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples = [
      [],
      [7],
      [1, 2],
      [2, 2],
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [3, 2, 1],
      [2, 2, 1, 2],
      [5, 2, 4, 6, 1, 3],
      [0, -2, -2, 4, 1],
      [1.5, -0.5, 1.5],
    ];

    for (const input of samples) {
      const steps = quickSortSteps(input);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildQuickSortQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...QUICKSORT_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = quickSortSteps([3, 1]);
    const first = buildQuickSortQuestion(steps, 0, createPredictRandom(42));
    const second = buildQuickSortQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildQuickSortQuestion(steps, 0, { next: () => 0 });
    const stay = buildQuickSortQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("pivot");
    expect(zeros?.correctId).toBe("pivot");
    expect(stay?.correctId).toBe("pivot");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "swap",
      "place",
      "done",
      "compare",
      "pivot",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "pivot",
      "compare",
      "swap",
      "place",
      "done",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = quickSortSteps([3, 1]);
    expect(() => buildQuickSortQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildQuickSortQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkQuickSortAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = quickSortSteps([3, 1, 2]);
    const swapQuestion = questionAt(steps, 3);
    expect(swapQuestion.correctId).toBe("swap");
    expect(checkQuickSortAnswer(swapQuestion, "swap")).toBe(true);
    expect(checkQuickSortAnswer(swapQuestion, "compare")).toBe(false);
    expect(checkQuickSortAnswer(swapQuestion, "pivot")).toBe(false);
    expect(checkQuickSortAnswer(swapQuestion, "place")).toBe(false);
    expect(checkQuickSortAnswer(swapQuestion, "done")).toBe(false);
    expect(checkQuickSortAnswer(swapQuestion, "start")).toBe(false);
    expect(checkQuickSortAnswer(swapQuestion, "partition")).toBe(false);
    expect(checkQuickSortAnswer(swapQuestion, "")).toBe(false);

    const finish = questionAt(steps, steps.length - 2);
    expect(finish.correctId).toBe("done");
    expect(checkQuickSortAnswer(finish, "done")).toBe(true);
    expect(checkQuickSortAnswer(finish, "place")).toBe(false);
    expect(checkQuickSortAnswer(finish, "swap")).toBe(false);
  });

  it("rejects every distractor on a sorted array, a reversal, and equal values", () => {
    const samples = [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
    ];
    for (const input of samples) {
      const steps = quickSortSteps(input);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkQuickSortAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkQuickSortAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
