import { describe, expect, it } from "vitest";
import { queueSteps, type QueueOperation, type QueueStep } from "./algorithms/queue.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  buildQueueQuestion,
  checkQueueAnswer,
  QUEUE_PREDICT_KINDS,
  QUEUE_PREDICT_LABELS,
  QUEUE_PREDICT_PROMPT,
} from "./queue-predict.ts";

function enqueue(value: number): QueueOperation {
  return { op: "enqueue", value };
}

const dequeue: QueueOperation = { op: "dequeue" };
const peek: QueueOperation = { op: "peek" };

function questionAt(steps: readonly QueueStep[], index: number): PredictQuestion {
  const question = buildQueueQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a queue question.");
  return question;
}

describe("buildQueueQuestion", () => {
  it("asks whether the next step enqueues, dequeues, peeks, or underflows", () => {
    const steps = queueSteps([enqueue(4)]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("enqueue");
    expect(question.prompt).toBe(QUEUE_PREDICT_PROMPT);
    expect(question.correctId).toBe("enqueue");
    expect(question.options.map((option) => option.id)).toEqual([
      "enqueue",
      "dequeue",
      "peek",
      "underflow",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      QUEUE_PREDICT_LABELS.enqueue,
      QUEUE_PREDICT_LABELS.dequeue,
      QUEUE_PREDICT_LABELS.peek,
      QUEUE_PREDICT_LABELS.underflow,
    ]);
  });

  it("names another enqueue when a value is already in the queue", () => {
    const steps = queueSteps([enqueue(4), enqueue(9)]);
    expect(steps.map((step) => step.action)).toEqual(["start", "enqueue", "enqueue"]);
    expect(steps[2]?.values).toEqual([4, 9]);
    expect(questionAt(steps, 1).correctId).toBe("enqueue");
  });

  it("names a peek that reads the front without removing it", () => {
    const steps = queueSteps([enqueue(4), enqueue(9), peek]);
    expect(steps[2]?.action).toBe("enqueue");
    expect(steps[3]?.action).toBe("peek");
    expect(steps[3]?.value).toBe(4);
    expect(steps[3]?.values).toEqual([4, 9]);
    expect(questionAt(steps, 2).correctId).toBe("peek");
  });

  it("names a dequeue that removes the front", () => {
    const steps = queueSteps([enqueue(4), enqueue(9), peek, dequeue]);
    const peeked = steps.findIndex((step) => step.action === "peek");
    expect(peeked).toBeGreaterThan(0);
    expect(steps[peeked + 1]?.action).toBe("dequeue");
    expect(steps[peeked + 1]?.value).toBe(4);
    expect(steps[peeked + 1]?.values).toEqual([9]);
    expect(questionAt(steps, peeked).correctId).toBe("dequeue");
  });

  it("names a later dequeue after one dequeue has left a new front", () => {
    const steps = queueSteps([dequeue, dequeue], [4, 9]);
    expect(steps.map((step) => step.action)).toEqual(["start", "dequeue", "dequeue"]);
    expect(steps[1]?.values).toEqual([9]);
    expect(steps[2]?.values).toEqual([]);
    expect(questionAt(steps, 0).correctId).toBe("dequeue");
    expect(questionAt(steps, 1).correctId).toBe("dequeue");
  });

  it("names an enqueue after a dequeue that still leaves a value", () => {
    const steps = queueSteps([dequeue, enqueue(2)], [4, 9]);
    expect(steps.map((step) => step.action)).toEqual(["start", "dequeue", "enqueue"]);
    expect(steps[2]?.values).toEqual([9, 2]);
    expect(questionAt(steps, 1).correctId).toBe("enqueue");
  });

  it("names underflow when dequeue or peek hits an empty queue", () => {
    const dequeued = queueSteps([dequeue]);
    expect(dequeued.map((step) => step.action)).toEqual(["start", "underflow"]);
    expect(dequeued[1]?.operation).toEqual({ op: "dequeue" });
    expect(questionAt(dequeued, 0).correctId).toBe("underflow");

    const peeked = queueSteps([peek]);
    expect(peeked.map((step) => step.action)).toEqual(["start", "underflow"]);
    expect(peeked[1]?.operation).toEqual({ op: "peek" });
    expect(questionAt(peeked, 0).correctId).toBe("underflow");

    const emptied = queueSteps([dequeue, dequeue], [4]);
    expect(emptied.map((step) => step.action)).toEqual(["start", "dequeue", "underflow"]);
    expect(emptied[2]?.operation).toEqual({ op: "dequeue" });
    expect(questionAt(emptied, 1).correctId).toBe("underflow");

    const emptyPeek = queueSteps([peek, dequeue], []);
    expect(emptyPeek.map((step) => step.action)).toEqual(["start", "underflow", "underflow"]);
    expect(emptyPeek[1]?.operation).toEqual({ op: "peek" });
    expect(emptyPeek[2]?.operation).toEqual({ op: "dequeue" });
    expect(questionAt(emptyPeek, 0).correctId).toBe("underflow");
    expect(questionAt(emptyPeek, 1).correctId).toBe("underflow");
  });

  it("asks nothing once the trace has finished", () => {
    const steps = queueSteps([peek], [4]);
    expect(steps.map((step) => step.action)).toEqual(["start", "peek"]);
    expect(questionAt(steps, 0).correctId).toBe("peek");
    expect(buildQueueQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildQueueQuestion(steps, steps.length)).toBeNull();
    expect(buildQueueQuestion(queueSteps([]), 0)).toBeNull();
    expect(buildQueueQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { operations: readonly QueueOperation[]; initial?: readonly number[] }[] = [
      { operations: [] },
      { operations: [enqueue(4)] },
      { operations: [enqueue(4), enqueue(9), peek, dequeue, enqueue(2), dequeue, dequeue] },
      { operations: [peek, dequeue], initial: [7, 2] },
      { operations: [dequeue, enqueue(2)], initial: [4, 9] },
      { operations: [dequeue, dequeue], initial: [4] },
      { operations: [dequeue] },
      { operations: [peek] },
      { operations: [peek, dequeue] },
      { operations: [enqueue(1), peek, dequeue, dequeue], initial: [3] },
      { operations: [dequeue, peek, enqueue(0), dequeue], initial: [8, 5] },
    ];

    for (const sample of samples) {
      const steps = queueSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildQueueQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...QUEUE_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = queueSteps([enqueue(4)]);
    const first = buildQueueQuestion(steps, 0, createPredictRandom(42));
    const second = buildQueueQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildQueueQuestion(steps, 0, { next: () => 0 });
    const stay = buildQueueQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("enqueue");
    expect(zeros?.correctId).toBe("enqueue");
    expect(stay?.correctId).toBe("enqueue");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "peek",
      "underflow",
      "dequeue",
      "enqueue",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "enqueue",
      "dequeue",
      "peek",
      "underflow",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = queueSteps([enqueue(4)]);
    expect(() => buildQueueQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildQueueQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkQueueAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = queueSteps([enqueue(4), enqueue(9), peek, dequeue]);
    const dequeueQuestion = questionAt(
      steps,
      steps.findIndex((step) => step.action === "peek"),
    );
    expect(dequeueQuestion.correctId).toBe("dequeue");
    expect(checkQueueAnswer(dequeueQuestion, "dequeue")).toBe(true);
    expect(checkQueueAnswer(dequeueQuestion, "enqueue")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "peek")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "underflow")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "start")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "push")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "done")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "finish")).toBe(false);
    expect(checkQueueAnswer(dequeueQuestion, "")).toBe(false);

    const finished = queueSteps([peek], [4]);
    const finish = questionAt(finished, finished.length - 2);
    expect(finish.correctId).toBe("peek");
    expect(checkQueueAnswer(finish, "peek")).toBe(true);
    expect(checkQueueAnswer(finish, "dequeue")).toBe(false);
    expect(checkQueueAnswer(finish, "enqueue")).toBe(false);
    expect(checkQueueAnswer(finish, "underflow")).toBe(false);

    const emptied = queueSteps([dequeue], []);
    const underflow = questionAt(emptied, 0);
    expect(underflow.correctId).toBe("underflow");
    expect(checkQueueAnswer(underflow, "underflow")).toBe(true);
    expect(checkQueueAnswer(underflow, "dequeue")).toBe(false);
    expect(checkQueueAnswer(underflow, "peek")).toBe(false);
  });

  it("rejects every distractor on an enqueue, a peek, a dequeue, and an empty queue", () => {
    const samples: { operations: readonly QueueOperation[]; initial?: readonly number[] }[] = [
      { operations: [enqueue(4), enqueue(9), peek, dequeue, enqueue(2), dequeue, dequeue] },
      { operations: [peek, dequeue], initial: [7, 2] },
      { operations: [dequeue, dequeue, peek] },
    ];
    for (const sample of samples) {
      const steps = queueSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkQueueAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkQueueAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
