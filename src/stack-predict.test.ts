import { describe, expect, it } from "vitest";
import { stackSteps, type StackOperation, type StackStep } from "./algorithms/stack.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  buildStackQuestion,
  checkStackAnswer,
  STACK_PREDICT_KINDS,
  STACK_PREDICT_LABELS,
  STACK_PREDICT_PROMPT,
} from "./stack-predict.ts";

function push(value: number): StackOperation {
  return { op: "push", value };
}

const pop: StackOperation = { op: "pop" };
const peek: StackOperation = { op: "peek" };

function questionAt(steps: readonly StackStep[], index: number): PredictQuestion {
  const question = buildStackQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a stack question.");
  return question;
}

describe("buildStackQuestion", () => {
  it("asks whether the next step pushes, pops, peeks, or underflows", () => {
    const steps = stackSteps([push(4)]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("push");
    expect(question.prompt).toBe(STACK_PREDICT_PROMPT);
    expect(question.correctId).toBe("push");
    expect(question.options.map((option) => option.id)).toEqual(["push", "pop", "peek", "underflow"]);
    expect(question.options.map((option) => option.label)).toEqual([
      STACK_PREDICT_LABELS.push,
      STACK_PREDICT_LABELS.pop,
      STACK_PREDICT_LABELS.peek,
      STACK_PREDICT_LABELS.underflow,
    ]);
  });

  it("names another push when a value is already on top", () => {
    const steps = stackSteps([push(4), push(9)]);
    expect(steps.map((step) => step.action)).toEqual(["start", "push", "push"]);
    expect(steps[2]?.values).toEqual([4, 9]);
    expect(questionAt(steps, 1).correctId).toBe("push");
  });

  it("names a peek that reads the top without removing it", () => {
    const steps = stackSteps([push(4), push(9), peek]);
    expect(steps[2]?.action).toBe("push");
    expect(steps[3]?.action).toBe("peek");
    expect(steps[3]?.value).toBe(9);
    expect(steps[3]?.values).toEqual([4, 9]);
    expect(questionAt(steps, 2).correctId).toBe("peek");
  });

  it("names a pop that removes the top", () => {
    const steps = stackSteps([push(4), push(9), peek, pop]);
    const peeked = steps.findIndex((step) => step.action === "peek");
    expect(peeked).toBeGreaterThan(0);
    expect(steps[peeked + 1]?.action).toBe("pop");
    expect(steps[peeked + 1]?.value).toBe(9);
    expect(steps[peeked + 1]?.values).toEqual([4]);
    expect(questionAt(steps, peeked).correctId).toBe("pop");
  });

  it("names a later pop after one pop has left a new top", () => {
    const steps = stackSteps([pop, pop], [4, 9]);
    expect(steps.map((step) => step.action)).toEqual(["start", "pop", "pop"]);
    expect(steps[1]?.values).toEqual([4]);
    expect(steps[2]?.values).toEqual([]);
    expect(questionAt(steps, 0).correctId).toBe("pop");
    expect(questionAt(steps, 1).correctId).toBe("pop");
  });

  it("names a push after a pop that still leaves a value", () => {
    const steps = stackSteps([pop, push(2)], [4, 9]);
    expect(steps.map((step) => step.action)).toEqual(["start", "pop", "push"]);
    expect(steps[2]?.values).toEqual([4, 2]);
    expect(questionAt(steps, 1).correctId).toBe("push");
  });

  it("names underflow when pop or peek hits an empty stack", () => {
    const popped = stackSteps([pop]);
    expect(popped.map((step) => step.action)).toEqual(["start", "underflow"]);
    expect(popped[1]?.operation).toEqual({ op: "pop" });
    expect(questionAt(popped, 0).correctId).toBe("underflow");

    const peeked = stackSteps([peek]);
    expect(peeked.map((step) => step.action)).toEqual(["start", "underflow"]);
    expect(peeked[1]?.operation).toEqual({ op: "peek" });
    expect(questionAt(peeked, 0).correctId).toBe("underflow");

    const emptied = stackSteps([pop, pop], [4]);
    expect(emptied.map((step) => step.action)).toEqual(["start", "pop", "underflow"]);
    expect(emptied[2]?.operation).toEqual({ op: "pop" });
    expect(questionAt(emptied, 1).correctId).toBe("underflow");

    const emptyPeek = stackSteps([peek, pop], []);
    expect(emptyPeek.map((step) => step.action)).toEqual(["start", "underflow", "underflow"]);
    expect(emptyPeek[1]?.operation).toEqual({ op: "peek" });
    expect(emptyPeek[2]?.operation).toEqual({ op: "pop" });
    expect(questionAt(emptyPeek, 0).correctId).toBe("underflow");
    expect(questionAt(emptyPeek, 1).correctId).toBe("underflow");
  });

  it("asks nothing once the trace has finished", () => {
    const steps = stackSteps([peek], [4]);
    expect(steps.map((step) => step.action)).toEqual(["start", "peek"]);
    expect(questionAt(steps, 0).correctId).toBe("peek");
    expect(buildStackQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildStackQuestion(steps, steps.length)).toBeNull();
    expect(buildStackQuestion(stackSteps([]), 0)).toBeNull();
    expect(buildStackQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { operations: readonly StackOperation[]; initial?: readonly number[] }[] = [
      { operations: [] },
      { operations: [push(4)] },
      { operations: [push(4), push(9), peek, pop, push(2), pop, pop] },
      { operations: [peek, pop], initial: [7, 2] },
      { operations: [pop, push(2)], initial: [4, 9] },
      { operations: [pop, pop], initial: [4] },
      { operations: [pop] },
      { operations: [peek] },
      { operations: [peek, pop] },
      { operations: [push(1), peek, pop, pop], initial: [3] },
      { operations: [pop, peek, push(0), pop], initial: [8, 5] },
    ];

    for (const sample of samples) {
      const steps = stackSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildStackQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...STACK_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = stackSteps([push(4)]);
    const first = buildStackQuestion(steps, 0, createPredictRandom(42));
    const second = buildStackQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildStackQuestion(steps, 0, { next: () => 0 });
    const stay = buildStackQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("push");
    expect(zeros?.correctId).toBe("push");
    expect(stay?.correctId).toBe("push");
    expect(zeros?.options.map((option) => option.id)).toEqual(["peek", "underflow", "pop", "push"]);
    expect(stay?.options.map((option) => option.id)).toEqual(["push", "pop", "peek", "underflow"]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = stackSteps([push(4)]);
    expect(() => buildStackQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildStackQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkStackAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = stackSteps([push(4), push(9), peek, pop]);
    const popQuestion = questionAt(
      steps,
      steps.findIndex((step) => step.action === "peek"),
    );
    expect(popQuestion.correctId).toBe("pop");
    expect(checkStackAnswer(popQuestion, "pop")).toBe(true);
    expect(checkStackAnswer(popQuestion, "push")).toBe(false);
    expect(checkStackAnswer(popQuestion, "peek")).toBe(false);
    expect(checkStackAnswer(popQuestion, "underflow")).toBe(false);
    expect(checkStackAnswer(popQuestion, "start")).toBe(false);
    expect(checkStackAnswer(popQuestion, "enqueue")).toBe(false);
    expect(checkStackAnswer(popQuestion, "done")).toBe(false);
    expect(checkStackAnswer(popQuestion, "finish")).toBe(false);
    expect(checkStackAnswer(popQuestion, "")).toBe(false);

    const finished = stackSteps([peek], [4]);
    const finish = questionAt(finished, finished.length - 2);
    expect(finish.correctId).toBe("peek");
    expect(checkStackAnswer(finish, "peek")).toBe(true);
    expect(checkStackAnswer(finish, "pop")).toBe(false);
    expect(checkStackAnswer(finish, "push")).toBe(false);
    expect(checkStackAnswer(finish, "underflow")).toBe(false);

    const emptied = stackSteps([pop], []);
    const underflow = questionAt(emptied, 0);
    expect(underflow.correctId).toBe("underflow");
    expect(checkStackAnswer(underflow, "underflow")).toBe(true);
    expect(checkStackAnswer(underflow, "pop")).toBe(false);
    expect(checkStackAnswer(underflow, "peek")).toBe(false);
  });

  it("rejects every distractor on a push, a peek, a pop, and an empty stack", () => {
    const samples: { operations: readonly StackOperation[]; initial?: readonly number[] }[] = [
      { operations: [push(4), push(9), peek, pop, push(2), pop, pop] },
      { operations: [peek, pop], initial: [7, 2] },
      { operations: [pop, pop, peek] },
    ];
    for (const sample of samples) {
      const steps = stackSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkStackAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkStackAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
