import { describe, expect, it } from "vitest";
import { mergeSortSteps, type MergeSortStep } from "./algorithms/merge-sort.ts";
import {
  buildMergeSortQuestion,
  checkMergeSortAnswer,
  MERGE_SORT_PREDICT_KINDS,
  MERGE_SORT_PREDICT_LABELS,
  MERGE_SORT_PREDICT_PROMPT,
} from "./merge-sort-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function questionAt(steps: readonly MergeSortStep[], index: number): PredictQuestion {
  const question = buildMergeSortQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a merge sort question.");
  return question;
}

describe("buildMergeSortQuestion", () => {
  it("asks whether the next step splits, compares, writes, or finishes", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("split");
    expect(question.prompt).toBe(MERGE_SORT_PREDICT_PROMPT);
    expect(question.correctId).toBe("split");
    expect(question.options.map((option) => option.id)).toEqual([
      "split",
      "compare",
      "write",
      "done",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      MERGE_SORT_PREDICT_LABELS.split,
      MERGE_SORT_PREDICT_LABELS.compare,
      MERGE_SORT_PREDICT_LABELS.write,
      MERGE_SORT_PREDICT_LABELS.done,
    ]);
  });

  it("names another split when the left half still needs dividing", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    expect(steps[1]?.action).toBe("split");
    expect(steps[2]?.action).toBe("split");
    expect(questionAt(steps, 1).correctId).toBe("split");
  });

  it("names a comparison after a two-element range is split", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    const split = steps.findIndex(
      (step, index) => step.action === "split" && steps[index + 1]?.action === "compare",
    );
    expect(split).toBeGreaterThan(0);
    expect(questionAt(steps, split).correctId).toBe("compare");
  });

  it("names a write after a comparison that takes the last value of one half", () => {
    const steps = mergeSortSteps([2, 1]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "split",
      "compare",
      "write",
      "write",
      "done",
    ]);
    const compare = steps.findIndex((step) => step.action === "compare");
    expect(steps[compare]?.taken).toBe("right");
    expect(questionAt(steps, compare).correctId).toBe("write");
  });

  it("names another comparison when both halves still have a value", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    const compare = steps.findIndex(
      (step, index) => step.action === "compare" && steps[index + 1]?.action === "compare",
    );
    expect(compare).toBeGreaterThan(0);
    expect(questionAt(steps, compare).correctId).toBe("compare");
  });

  it("names another write while a merged run is still being copied back", () => {
    const steps = mergeSortSteps([1, 2]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "split",
      "compare",
      "write",
      "write",
      "done",
    ]);
    const write = steps.findIndex((step) => step.action === "write");
    expect(steps[write + 1]?.action).toBe("write");
    expect(questionAt(steps, write).correctId).toBe("write");
  });

  it("names another split when a sibling range still needs dividing", () => {
    const steps = mergeSortSteps([4, 3, 2, 1]);
    const write = steps.findIndex(
      (step, index) => step.action === "write" && steps[index + 1]?.action === "split",
    );
    expect(write).toBeGreaterThan(0);
    expect(questionAt(steps, write).correctId).toBe("split");
  });

  it("names finish on the step before the sorted array", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    const beforeDone = steps.length - 2;
    expect(steps[beforeDone]?.action).toBe("write");
    expect(steps[beforeDone + 1]?.action).toBe("done");
    expect(questionAt(steps, beforeDone).correctId).toBe("done");
  });

  it("asks nothing on the last step, past the end, an empty array, or a single value", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    expect(buildMergeSortQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildMergeSortQuestion(steps, steps.length)).toBeNull();
    expect(buildMergeSortQuestion(mergeSortSteps([]), 0)).toBeNull();
    expect(buildMergeSortQuestion(mergeSortSteps([7]), 0)).toBeNull();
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
      const steps = mergeSortSteps(input);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildMergeSortQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...MERGE_SORT_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = mergeSortSteps([3, 1]);
    const first = buildMergeSortQuestion(steps, 0, createPredictRandom(42));
    const second = buildMergeSortQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildMergeSortQuestion(steps, 0, { next: () => 0 });
    const stay = buildMergeSortQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("split");
    expect(zeros?.correctId).toBe("split");
    expect(stay?.correctId).toBe("split");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "write",
      "done",
      "compare",
      "split",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "split",
      "compare",
      "write",
      "done",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = mergeSortSteps([3, 1]);
    expect(() => buildMergeSortQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildMergeSortQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkMergeSortAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    const writeQuestion = questionAt(steps, 3);
    expect(writeQuestion.correctId).toBe("write");
    expect(checkMergeSortAnswer(writeQuestion, "write")).toBe(true);
    expect(checkMergeSortAnswer(writeQuestion, "compare")).toBe(false);
    expect(checkMergeSortAnswer(writeQuestion, "split")).toBe(false);
    expect(checkMergeSortAnswer(writeQuestion, "done")).toBe(false);
    expect(checkMergeSortAnswer(writeQuestion, "start")).toBe(false);
    expect(checkMergeSortAnswer(writeQuestion, "merge")).toBe(false);
    expect(checkMergeSortAnswer(writeQuestion, "")).toBe(false);

    const finish = questionAt(steps, steps.length - 2);
    expect(finish.correctId).toBe("done");
    expect(checkMergeSortAnswer(finish, "done")).toBe(true);
    expect(checkMergeSortAnswer(finish, "write")).toBe(false);
    expect(checkMergeSortAnswer(finish, "compare")).toBe(false);
  });

  it("rejects every distractor on a sorted array, a reversal, and equal values", () => {
    const samples = [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
    ];
    for (const input of samples) {
      const steps = mergeSortSteps(input);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkMergeSortAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkMergeSortAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
