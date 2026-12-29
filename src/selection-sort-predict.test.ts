import { describe, expect, it } from "vitest";
import { selectionSortSteps, type SelectionSortStep } from "./algorithms/selection-sort.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  buildSelectionSortQuestion,
  checkSelectionSortAnswer,
  SELECTION_SORT_PREDICT_KINDS,
  SELECTION_SORT_PREDICT_LABELS,
  SELECTION_SORT_PREDICT_PROMPT,
} from "./selection-sort-predict.ts";

function questionAt(steps: readonly SelectionSortStep[], index: number): PredictQuestion {
  const question = buildSelectionSortQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a selection sort question.");
  return question;
}

describe("buildSelectionSortQuestion", () => {
  it("asks whether the next step records a minimum, compares, swaps, or finishes", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("min");
    expect(question.prompt).toBe(SELECTION_SORT_PREDICT_PROMPT);
    expect(question.correctId).toBe("min");
    expect(question.options.map((option) => option.id)).toEqual(["min", "compare", "swap", "done"]);
    expect(question.options.map((option) => option.label)).toEqual([
      SELECTION_SORT_PREDICT_LABELS.min,
      SELECTION_SORT_PREDICT_LABELS.compare,
      SELECTION_SORT_PREDICT_LABELS.swap,
      SELECTION_SORT_PREDICT_LABELS.done,
    ]);
  });

  it("names a comparison after the opening minimum of a pass", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    expect(steps[1]?.action).toBe("min");
    expect(questionAt(steps, 1).correctId).toBe("compare");
  });

  it("names a new minimum after a strictly smaller scanned value", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    expect(steps[2]?.action).toBe("compare");
    expect(steps[2]?.smaller).toBe(true);
    expect(questionAt(steps, 2).correctId).toBe("min");
  });

  it("names another comparison when the scanned value is not smaller", () => {
    const steps = selectionSortSteps([1, 2, 3, 4]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "min",
      "compare",
      "compare",
      "compare",
      "min",
      "compare",
      "compare",
      "min",
      "compare",
      "done",
    ]);
    expect(steps[2]?.action).toBe("compare");
    expect(steps[2]?.smaller).toBe(false);
    expect(questionAt(steps, 2).correctId).toBe("compare");
    expect(steps.some((step) => step.action === "swap")).toBe(false);
  });

  it("names a swap after the scan finds a minimum that is not already seated", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    expect(steps[4]?.action).toBe("compare");
    expect(steps[4]?.smaller).toBe(false);
    expect(steps[5]?.action).toBe("swap");
    expect(questionAt(steps, 4).correctId).toBe("swap");
  });

  it("names the next pass minimum after a swap", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    expect(steps[5]?.action).toBe("swap");
    expect(steps[6]?.action).toBe("min");
    expect(questionAt(steps, 5).correctId).toBe("min");
  });

  it("names finish when the last remaining pair is already in order", () => {
    const steps = selectionSortSteps([2, 2]);
    expect(steps.map((step) => step.action)).toEqual(["start", "min", "compare", "done"]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(questionAt(steps, 2).correctId).toBe("done");
  });

  it("names finish on the step before the sorted array", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    const beforeDone = steps.length - 2;
    expect(steps[beforeDone]?.action).toBe("swap");
    expect(steps[beforeDone + 1]?.action).toBe("done");
    expect(questionAt(steps, beforeDone).correctId).toBe("done");
  });

  it("asks nothing on the last step, past the end, an empty array, or a single value", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    expect(buildSelectionSortQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildSelectionSortQuestion(steps, steps.length)).toBeNull();
    expect(buildSelectionSortQuestion(selectionSortSteps([]), 0)).toBeNull();
    expect(buildSelectionSortQuestion(selectionSortSteps([7]), 0)).toBeNull();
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
      const steps = selectionSortSteps(input);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildSelectionSortQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...SELECTION_SORT_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = selectionSortSteps([3, 1]);
    const first = buildSelectionSortQuestion(steps, 0, createPredictRandom(42));
    const second = buildSelectionSortQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildSelectionSortQuestion(steps, 0, { next: () => 0 });
    const stay = buildSelectionSortQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("min");
    expect(zeros?.correctId).toBe("min");
    expect(stay?.correctId).toBe("min");
    expect(zeros?.options.map((option) => option.id)).toEqual(["swap", "done", "compare", "min"]);
    expect(stay?.options.map((option) => option.id)).toEqual(["min", "compare", "swap", "done"]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = selectionSortSteps([3, 1]);
    expect(() => buildSelectionSortQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildSelectionSortQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkSelectionSortAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    const swapQuestion = questionAt(steps, 4);
    expect(swapQuestion.correctId).toBe("swap");
    expect(checkSelectionSortAnswer(swapQuestion, "swap")).toBe(true);
    expect(checkSelectionSortAnswer(swapQuestion, "compare")).toBe(false);
    expect(checkSelectionSortAnswer(swapQuestion, "min")).toBe(false);
    expect(checkSelectionSortAnswer(swapQuestion, "done")).toBe(false);
    expect(checkSelectionSortAnswer(swapQuestion, "start")).toBe(false);
    expect(checkSelectionSortAnswer(swapQuestion, "select")).toBe(false);
    expect(checkSelectionSortAnswer(swapQuestion, "")).toBe(false);

    const finish = questionAt(steps, steps.length - 2);
    expect(finish.correctId).toBe("done");
    expect(checkSelectionSortAnswer(finish, "done")).toBe(true);
    expect(checkSelectionSortAnswer(finish, "swap")).toBe(false);
    expect(checkSelectionSortAnswer(finish, "compare")).toBe(false);
  });

  it("rejects every distractor on a sorted array, a reversal, and equal values", () => {
    const samples = [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
    ];
    for (const input of samples) {
      const steps = selectionSortSteps(input);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkSelectionSortAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkSelectionSortAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
