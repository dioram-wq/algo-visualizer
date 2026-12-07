import { describe, expect, it } from "vitest";
import { heapSteps, type HeapOperation, type HeapStep } from "./algorithms/heap.ts";
import {
  buildHeapQuestion,
  checkHeapAnswer,
  HEAP_PREDICT_KINDS,
  HEAP_PREDICT_LABELS,
  HEAP_PREDICT_PROMPT,
} from "./heap-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function insert(value: number): HeapOperation {
  return { op: "insert", value };
}

const extractMin: HeapOperation = { op: "extract-min" };
const peek: HeapOperation = { op: "peek" };

function questionAt(steps: readonly HeapStep[], index: number): PredictQuestion {
  const question = buildHeapQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a heap question.");
  return question;
}

describe("buildHeapQuestion", () => {
  it("asks whether the next step inserts, compares, swaps, extracts, moves, peeks, or underflows", () => {
    const steps = heapSteps([insert(5)]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("insert");
    expect(question.prompt).toBe(HEAP_PREDICT_PROMPT);
    expect(question.correctId).toBe("insert");
    expect(question.options.map((option) => option.id)).toEqual([
      "insert",
      "compare",
      "swap",
      "extract-min",
      "last-to-root",
      "peek",
      "underflow",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      HEAP_PREDICT_LABELS.insert,
      HEAP_PREDICT_LABELS.compare,
      HEAP_PREDICT_LABELS.swap,
      HEAP_PREDICT_LABELS["extract-min"],
      HEAP_PREDICT_LABELS["last-to-root"],
      HEAP_PREDICT_LABELS.peek,
      HEAP_PREDICT_LABELS.underflow,
    ]);
  });

  it("names a comparison after a value is appended below a larger parent", () => {
    const steps = heapSteps([insert(5), insert(3)]);
    const appended = steps.findIndex(
      (step, index) => step.action === "insert" && steps[index + 1]?.action === "compare",
    );
    expect(appended).toBeGreaterThan(0);
    expect(steps[appended + 1]?.against).toBe("parent");
    expect(questionAt(steps, appended).correctId).toBe("compare");
  });

  it("names a swap after a sift-up comparison that finds a smaller child", () => {
    const steps = heapSteps([insert(5), insert(3)]);
    const compare = steps.findIndex(
      (step) => step.action === "compare" && step.against === "parent" && step.relation === "less",
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.action).toBe("swap");
    expect(steps[compare + 1]?.against).toBe("parent");
    expect(questionAt(steps, compare).correctId).toBe("swap");
  });

  it("names another comparison when a swapped value is still smaller than its parent", () => {
    const steps = heapSteps([insert(8), insert(7), insert(6), insert(1)]);
    const swap = steps.findIndex(
      (step, index) => step.action === "swap" && steps[index + 1]?.action === "compare",
    );
    expect(swap).toBeGreaterThan(0);
    expect(steps[swap + 1]?.against).toBe("parent");
    expect(questionAt(steps, swap).correctId).toBe("compare");
  });

  it("names the next operation when the child is not smaller than its parent", () => {
    const steps = heapSteps([insert(5), insert(8), peek]);
    const compare = steps.findIndex(
      (step) =>
        step.action === "compare" && step.against === "parent" && step.relation === "greater",
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.action).toBe("peek");
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(questionAt(steps, compare).correctId).toBe("peek");
  });

  it("names a comparison of the two children, then of the smaller child", () => {
    const steps = heapSteps([extractMin], [1, 4, 5, 6]);
    const children = steps.findIndex(
      (step) => step.action === "compare" && step.against === "children",
    );
    expect(children).toBeGreaterThan(0);
    expect(steps[children - 1]?.action).toBe("last-to-root");
    expect(questionAt(steps, children - 1).correctId).toBe("compare");
    expect(steps[children + 1]?.action).toBe("compare");
    expect(steps[children + 1]?.against).toBe("child");
    expect(questionAt(steps, children).correctId).toBe("compare");
  });

  it("names a swap after the parent is greater than the smaller child", () => {
    const steps = heapSteps([extractMin], [1, 4, 5, 6]);
    const child = steps.findIndex(
      (step) => step.action === "compare" && step.against === "child" && step.relation === "greater",
    );
    expect(child).toBeGreaterThan(0);
    expect(steps[child + 1]?.action).toBe("swap");
    expect(steps[child + 1]?.against).toBe("child");
    expect(questionAt(steps, child).correctId).toBe("swap");
  });

  it("names underflow when extract-min or peek hits an empty heap", () => {
    const extracted = heapSteps([extractMin]);
    expect(extracted.map((step) => step.action)).toEqual(["start", "underflow"]);
    expect(questionAt(extracted, 0).correctId).toBe("underflow");

    const peeked = heapSteps([peek]);
    expect(peeked.map((step) => step.action)).toEqual(["start", "underflow"]);
    expect(questionAt(peeked, 0).correctId).toBe("underflow");
  });

  it("asks nothing once the trace has finished", () => {
    const steps = heapSteps([peek], [4]);
    expect(steps.map((step) => step.action)).toEqual(["start", "peek"]);
    expect(questionAt(steps, 0).correctId).toBe("peek");
    expect(buildHeapQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildHeapQuestion(steps, steps.length)).toBeNull();
    expect(buildHeapQuestion(heapSteps([]), 0)).toBeNull();

    const stopped = heapSteps([extractMin], [1, 3, 2]);
    const lastCompare = stopped.findIndex(
      (step) => step.action === "compare" && step.against === "child" && step.relation === "less",
    );
    expect(lastCompare).toBe(stopped.length - 1);
    expect(stopped.some((step) => step.action === "swap")).toBe(false);
    expect(buildHeapQuestion(stopped, lastCompare)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { operations: readonly HeapOperation[]; initial?: readonly number[] }[] = [
      { operations: [] },
      { operations: [insert(5)] },
      { operations: [insert(5), insert(3), insert(8), insert(1), extractMin, peek] },
      { operations: [insert(2), insert(2)] },
      { operations: [peek], initial: [4] },
      { operations: [extractMin], initial: [7] },
      { operations: [extractMin] },
      { operations: [peek] },
      { operations: [extractMin], initial: [1, 4, 5, 6] },
      { operations: [extractMin, extractMin, peek], initial: [1, 3, 2] },
      { operations: [insert(1), peek, extractMin], initial: [2, 4, 6] },
    ];

    for (const sample of samples) {
      const steps = heapSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildHeapQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...HEAP_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = heapSteps([insert(5)]);
    const first = buildHeapQuestion(steps, 0, createPredictRandom(42));
    const second = buildHeapQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildHeapQuestion(steps, 0, { next: () => 0 });
    const stay = buildHeapQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("insert");
    expect(zeros?.correctId).toBe("insert");
    expect(stay?.correctId).toBe("insert");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "swap",
      "extract-min",
      "last-to-root",
      "peek",
      "underflow",
      "compare",
      "insert",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "insert",
      "compare",
      "swap",
      "extract-min",
      "last-to-root",
      "peek",
      "underflow",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = heapSteps([insert(5)]);
    expect(() => buildHeapQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildHeapQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkHeapAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = heapSteps([insert(5), insert(3)]);
    const swapQuestion = questionAt(
      steps,
      steps.findIndex((step) => step.action === "compare"),
    );
    expect(swapQuestion.correctId).toBe("swap");
    expect(checkHeapAnswer(swapQuestion, "swap")).toBe(true);
    expect(checkHeapAnswer(swapQuestion, "compare")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "insert")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "extract-min")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "last-to-root")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "peek")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "underflow")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "start")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "done")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "finish")).toBe(false);
    expect(checkHeapAnswer(swapQuestion, "")).toBe(false);

    const finished = heapSteps([peek], [4]);
    const finish = questionAt(finished, finished.length - 2);
    expect(finish.correctId).toBe("peek");
    expect(checkHeapAnswer(finish, "peek")).toBe(true);
    expect(checkHeapAnswer(finish, "compare")).toBe(false);
    expect(checkHeapAnswer(finish, "swap")).toBe(false);
    expect(checkHeapAnswer(finish, "done")).toBe(false);
  });

  it("rejects every distractor on an insert sift, an extract-min, and an empty heap", () => {
    const samples: { operations: readonly HeapOperation[]; initial?: readonly number[] }[] = [
      { operations: [insert(5), insert(3), insert(8), insert(1), extractMin, peek] },
      { operations: [extractMin], initial: [1, 4, 5, 6] },
      { operations: [extractMin, peek] },
    ];
    for (const sample of samples) {
      const steps = heapSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkHeapAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkHeapAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
