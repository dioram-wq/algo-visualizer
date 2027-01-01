import { describe, expect, it } from "vitest";
import { bubbleSortSteps, type BubbleSortStep } from "./algorithms/bubble-sort.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  buildBubbleSortQuestion,
  checkBubbleSortAnswer,
  BUBBLE_SORT_PREDICT_KINDS,
  BUBBLE_SORT_PREDICT_LABELS,
  BUBBLE_SORT_PREDICT_PROMPT,
} from "./bubble-sort-predict.ts";

function questionAt(steps: readonly BubbleSortStep[], index: number): PredictQuestion {
  const question = buildBubbleSortQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a bubble sort question.");
  return question;
}

describe("buildBubbleSortQuestion", () => {
  it("asks whether the next step compares, swaps, seats a pass, stops early, or finishes", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("compare");
    expect(question.prompt).toBe(BUBBLE_SORT_PREDICT_PROMPT);
    expect(question.correctId).toBe("compare");
    expect(question.options.map((option) => option.id)).toEqual([
      "compare",
      "swap",
      "pass",
      "early",
      "done",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      BUBBLE_SORT_PREDICT_LABELS.compare,
      BUBBLE_SORT_PREDICT_LABELS.swap,
      BUBBLE_SORT_PREDICT_LABELS.pass,
      BUBBLE_SORT_PREDICT_LABELS.early,
      BUBBLE_SORT_PREDICT_LABELS.done,
    ]);
  });

  it("names a swap after an out-of-order adjacent pair", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps[1]?.action).toBe("compare");
    expect(steps[1]?.outOfOrder).toBe(true);
    expect(questionAt(steps, 1).correctId).toBe("swap");
  });

  it("names another comparison after a swap that is not the last of the pass", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps[2]?.action).toBe("swap");
    expect(steps[3]?.action).toBe("compare");
    expect(questionAt(steps, 2).correctId).toBe("compare");
  });

  it("names another comparison when the adjacent pair is already in order", () => {
    const steps = bubbleSortSteps([1, 2, 3, 4]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "compare",
      "compare",
      "compare",
      "early",
      "done",
    ]);
    expect(steps[1]?.action).toBe("compare");
    expect(steps[1]?.outOfOrder).toBe(false);
    expect(questionAt(steps, 1).correctId).toBe("compare");
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(steps.some((step) => step.action === "pass")).toBe(false);
  });

  it("names a pass after the last swap of a bubbling sweep", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps[4]?.action).toBe("swap");
    expect(steps[5]?.action).toBe("pass");
    expect(questionAt(steps, 4).correctId).toBe("pass");
  });

  it("names the next pass comparison after a seated value", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps[5]?.action).toBe("pass");
    expect(steps[6]?.action).toBe("compare");
    expect(questionAt(steps, 5).correctId).toBe("compare");
  });

  it("names an early stop when a pass makes no swaps", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps[6]?.action).toBe("compare");
    expect(steps[6]?.outOfOrder).toBe(false);
    expect(steps[7]?.action).toBe("early");
    expect(questionAt(steps, 6).correctId).toBe("early");
  });

  it("names finish after an early stop", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps[7]?.action).toBe("early");
    expect(steps[8]?.action).toBe("done");
    expect(questionAt(steps, 7).correctId).toBe("done");
  });

  it("names finish when equal values stay in place on the only pass", () => {
    const steps = bubbleSortSteps([2, 2]);
    expect(steps.map((step) => step.action)).toEqual(["start", "compare", "early", "done"]);
    expect(steps[1]?.outOfOrder).toBe(false);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(questionAt(steps, 1).correctId).toBe("early");
    expect(questionAt(steps, 2).correctId).toBe("done");
  });

  it("names finish on the step before the sorted array after the last pass", () => {
    const steps = bubbleSortSteps([4, 3, 2, 1]);
    const beforeDone = steps.length - 2;
    expect(steps[beforeDone]?.action).toBe("pass");
    expect(steps[beforeDone + 1]?.action).toBe("done");
    expect(steps.some((step) => step.action === "early")).toBe(false);
    expect(questionAt(steps, beforeDone).correctId).toBe("done");
  });

  it("asks nothing on the last step, past the end, an empty array, or a single value", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(buildBubbleSortQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildBubbleSortQuestion(steps, steps.length)).toBeNull();
    expect(buildBubbleSortQuestion(bubbleSortSteps([]), 0)).toBeNull();
    expect(buildBubbleSortQuestion(bubbleSortSteps([7]), 0)).toBeNull();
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
      const steps = bubbleSortSteps(input);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildBubbleSortQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...BUBBLE_SORT_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = bubbleSortSteps([3, 1]);
    const first = buildBubbleSortQuestion(steps, 0, createPredictRandom(42));
    const second = buildBubbleSortQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildBubbleSortQuestion(steps, 0, { next: () => 0 });
    const stay = buildBubbleSortQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("compare");
    expect(zeros?.correctId).toBe("compare");
    expect(stay?.correctId).toBe("compare");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "pass",
      "early",
      "done",
      "swap",
      "compare",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "compare",
      "swap",
      "pass",
      "early",
      "done",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = bubbleSortSteps([3, 1]);
    expect(() => buildBubbleSortQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildBubbleSortQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkBubbleSortAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    const swapQuestion = questionAt(steps, 1);
    expect(swapQuestion.correctId).toBe("swap");
    expect(checkBubbleSortAnswer(swapQuestion, "swap")).toBe(true);
    expect(checkBubbleSortAnswer(swapQuestion, "compare")).toBe(false);
    expect(checkBubbleSortAnswer(swapQuestion, "pass")).toBe(false);
    expect(checkBubbleSortAnswer(swapQuestion, "early")).toBe(false);
    expect(checkBubbleSortAnswer(swapQuestion, "done")).toBe(false);
    expect(checkBubbleSortAnswer(swapQuestion, "start")).toBe(false);
    expect(checkBubbleSortAnswer(swapQuestion, "bubble")).toBe(false);
    expect(checkBubbleSortAnswer(swapQuestion, "")).toBe(false);

    const finish = questionAt(steps, steps.length - 2);
    expect(finish.correctId).toBe("done");
    expect(checkBubbleSortAnswer(finish, "done")).toBe(true);
    expect(checkBubbleSortAnswer(finish, "early")).toBe(false);
    expect(checkBubbleSortAnswer(finish, "pass")).toBe(false);
  });

  it("rejects every distractor on a sorted array, a reversal, and equal values", () => {
    const samples = [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
    ];
    for (const input of samples) {
      const steps = bubbleSortSteps(input);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkBubbleSortAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkBubbleSortAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
