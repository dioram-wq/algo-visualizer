import { describe, expect, it } from "vitest";
import { bstSteps, type BstOperation, type BstStep } from "./algorithms/bst.ts";
import {
  BST_PREDICT_KINDS,
  BST_PREDICT_LABELS,
  BST_PREDICT_PROMPT,
  buildBstQuestion,
  checkBstAnswer,
} from "./bst-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function insert(value: number): BstOperation {
  return { op: "insert", value };
}

function search(value: number): BstOperation {
  return { op: "search", value };
}

function questionAt(steps: readonly BstStep[], index: number): PredictQuestion {
  const question = buildBstQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a binary search tree question.");
  return question;
}

describe("buildBstQuestion", () => {
  it("asks whether the next step compares, goes left or right, inserts, reports a duplicate, finds the value, or reports a miss", () => {
    const steps = bstSteps([insert(8)]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("insert");
    expect(question.prompt).toBe(BST_PREDICT_PROMPT);
    expect(question.correctId).toBe("insert");
    expect(question.options.map((option) => option.id)).toEqual([
      "insert",
      "compare",
      "go-left",
      "go-right",
      "duplicate",
      "found",
      "not-found",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      BST_PREDICT_LABELS.insert,
      BST_PREDICT_LABELS.compare,
      BST_PREDICT_LABELS["go-left"],
      BST_PREDICT_LABELS["go-right"],
      BST_PREDICT_LABELS.duplicate,
      BST_PREDICT_LABELS.found,
      BST_PREDICT_LABELS["not-found"],
    ]);
  });

  it("names a comparison after the root is already in the tree", () => {
    const steps = bstSteps([insert(8), insert(3)]);
    expect(steps[1]?.action).toBe("insert");
    expect(steps[1]?.side).toBeNull();
    expect(steps[2]?.action).toBe("compare");
    expect(steps[2]?.relation).toBe("less");
    expect(questionAt(steps, 1).correctId).toBe("compare");
  });

  it("names a new left leaf when the smaller side is empty", () => {
    const steps = bstSteps([insert(8), insert(3)]);
    const compare = steps.findIndex(
      (step) => step.action === "compare" && step.relation === "less" && step.value === 3,
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.action).toBe("insert");
    expect(steps[compare + 1]?.side).toBe("left");
    expect(questionAt(steps, compare).correctId).toBe("insert");
  });

  it("names a new right leaf when the larger side is empty", () => {
    const steps = bstSteps([insert(8), insert(10)]);
    const compare = steps.findIndex(
      (step) => step.action === "compare" && step.relation === "greater" && step.value === 10,
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.action).toBe("insert");
    expect(steps[compare + 1]?.side).toBe("right");
    expect(questionAt(steps, compare).correctId).toBe("insert");
  });

  it("names go left when a smaller value has an existing child to follow", () => {
    const steps = bstSteps([insert(8), insert(3), insert(1)]);
    const compare = steps.findIndex(
      (step, index) =>
        step.action === "compare" &&
        step.relation === "less" &&
        step.value === 1 &&
        steps[index + 1]?.action === "go-left",
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.side).toBe("left");
    expect(questionAt(steps, compare).correctId).toBe("go-left");
  });

  it("names go right when a larger value has an existing child to follow", () => {
    const steps = bstSteps([insert(8), insert(10), insert(14)]);
    const compare = steps.findIndex(
      (step, index) =>
        step.action === "compare" &&
        step.relation === "greater" &&
        step.value === 14 &&
        steps[index + 1]?.action === "go-right",
    );
    expect(compare).toBeGreaterThan(0);
    expect(steps[compare + 1]?.side).toBe("right");
    expect(questionAt(steps, compare).correctId).toBe("go-right");
  });

  it("names a duplicate when an insert meets a value already in the tree", () => {
    const steps = bstSteps([insert(8), insert(3), insert(3)]);
    const equal = steps.findIndex(
      (step) => step.action === "compare" && step.relation === "equal" && step.operation?.op === "insert",
    );
    expect(equal).toBeGreaterThan(0);
    expect(steps[equal + 1]?.action).toBe("duplicate");
    expect(steps.filter((step) => step.action === "insert")).toHaveLength(2);
    expect(questionAt(steps, equal).correctId).toBe("duplicate");
  });

  it("names found when a search meets an equal node", () => {
    const steps = bstSteps([insert(8), insert(3), search(3)]);
    const equal = steps.findIndex(
      (step) => step.action === "compare" && step.relation === "equal" && step.operation?.op === "search",
    );
    expect(equal).toBeGreaterThan(0);
    expect(steps[equal + 1]?.action).toBe("found");
    expect(questionAt(steps, equal).correctId).toBe("found");
  });

  it("names not found when a search hits an empty tree", () => {
    const steps = bstSteps([search(4)]);
    expect(steps.map((step) => step.action)).toEqual(["start", "not-found"]);
    expect(steps[1]?.nodeId).toBeNull();
    expect(questionAt(steps, 0).correctId).toBe("not-found");
  });

  it("names not found when the next child is missing", () => {
    const steps = bstSteps([insert(8), search(9), search(2)]);
    const greater = steps.findIndex(
      (step) => step.action === "compare" && step.relation === "greater" && step.value === 9,
    );
    expect(greater).toBeGreaterThan(0);
    expect(steps[greater + 1]?.action).toBe("not-found");
    expect(steps[greater + 1]?.side).toBe("right");
    expect(questionAt(steps, greater).correctId).toBe("not-found");

    const less = steps.findIndex(
      (step) => step.action === "compare" && step.relation === "less" && step.value === 2,
    );
    expect(less).toBeGreaterThan(greater);
    expect(steps[less + 1]?.action).toBe("not-found");
    expect(steps[less + 1]?.side).toBe("left");
    expect(questionAt(steps, less).correctId).toBe("not-found");
    expect(steps.some((step) => step.action === "go-left" || step.action === "go-right")).toBe(false);
  });

  it("asks nothing once the trace has finished", () => {
    const steps = bstSteps([insert(8), search(8)]);
    expect(steps.map((step) => step.action)).toEqual(["start", "insert", "compare", "found"]);
    expect(questionAt(steps, steps.length - 2).correctId).toBe("found");
    expect(buildBstQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildBstQuestion(steps, steps.length)).toBeNull();
    expect(buildBstQuestion(bstSteps([]), 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: readonly (readonly BstOperation[])[] = [
      [],
      [insert(8)],
      [search(4)],
      [insert(8), insert(3), insert(10)],
      [insert(8), insert(3), insert(1), insert(6), insert(14)],
      [insert(8), insert(3), insert(3), search(3), insert(8), insert(1)],
      [insert(8), search(9), search(2), search(8)],
      [insert(0), insert(-2), insert(5), search(-2), search(4)],
      [insert(2), insert(2), search(2)],
    ];

    for (const operations of samples) {
      const steps = bstSteps(operations);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildBstQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...BST_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = bstSteps([insert(8)]);
    const first = buildBstQuestion(steps, 0, createPredictRandom(42));
    const second = buildBstQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildBstQuestion(steps, 0, { next: () => 0 });
    const stay = buildBstQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("insert");
    expect(zeros?.correctId).toBe("insert");
    expect(stay?.correctId).toBe("insert");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "go-left",
      "go-right",
      "duplicate",
      "found",
      "not-found",
      "compare",
      "insert",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "insert",
      "compare",
      "go-left",
      "go-right",
      "duplicate",
      "found",
      "not-found",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = bstSteps([insert(8)]);
    expect(() => buildBstQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildBstQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkBstAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = bstSteps([insert(8), insert(3), insert(3), search(3)]);
    const duplicateQuestion = questionAt(
      steps,
      steps.findIndex((step) => step.action === "compare" && step.relation === "equal"),
    );
    expect(duplicateQuestion.correctId).toBe("duplicate");
    expect(checkBstAnswer(duplicateQuestion, "duplicate")).toBe(true);
    expect(checkBstAnswer(duplicateQuestion, "compare")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "go-left")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "go-right")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "insert")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "found")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "not-found")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "start")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "done")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "finish")).toBe(false);
    expect(checkBstAnswer(duplicateQuestion, "")).toBe(false);

    const finished = bstSteps([search(4)]);
    const miss = questionAt(finished, finished.length - 2);
    expect(miss.correctId).toBe("not-found");
    expect(checkBstAnswer(miss, "not-found")).toBe(true);
    expect(checkBstAnswer(miss, "found")).toBe(false);
    expect(checkBstAnswer(miss, "compare")).toBe(false);
    expect(checkBstAnswer(miss, "done")).toBe(false);
  });

  it("rejects every distractor on an insert walk, a search hit, and a miss", () => {
    const samples: readonly (readonly BstOperation[])[] = [
      [insert(8), insert(3), insert(10), insert(1), insert(6), search(6), search(7)],
      [insert(8), insert(8), search(8)],
      [search(4), insert(4), search(1)],
    ];
    for (const operations of samples) {
      const steps = bstSteps(operations);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkBstAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkBstAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
