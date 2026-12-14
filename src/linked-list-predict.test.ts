import { describe, expect, it } from "vitest";
import {
  linkedListSteps,
  type LinkedListOperation,
  type LinkedListStep,
} from "./algorithms/linked-list.ts";
import {
  buildLinkedListQuestion,
  checkLinkedListAnswer,
  LINKED_LIST_PREDICT_KINDS,
  LINKED_LIST_PREDICT_LABELS,
  LINKED_LIST_PREDICT_PROMPT,
} from "./linked-list-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function insertHead(value: number): LinkedListOperation {
  return { op: "insert-head", value };
}

function insertTail(value: number): LinkedListOperation {
  return { op: "insert-tail", value };
}

function search(value: number): LinkedListOperation {
  return { op: "search", value };
}

function remove(value: number): LinkedListOperation {
  return { op: "delete", value };
}

function questionAt(steps: readonly LinkedListStep[], index: number): PredictQuestion {
  const question = buildLinkedListQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a linked list question.");
  return question;
}

describe("buildLinkedListQuestion", () => {
  it("asks whether the next step inserts at the head, inserts at the tail, finds, deletes, or misses", () => {
    const steps = linkedListSteps([insertHead(4)]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("insert-head");
    expect(question.prompt).toBe(LINKED_LIST_PREDICT_PROMPT);
    expect(question.correctId).toBe("insert-head");
    expect(question.options.map((option) => option.id)).toEqual([
      "insert-head",
      "insert-tail",
      "search",
      "delete",
      "not-found",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      LINKED_LIST_PREDICT_LABELS["insert-head"],
      LINKED_LIST_PREDICT_LABELS["insert-tail"],
      LINKED_LIST_PREDICT_LABELS.search,
      LINKED_LIST_PREDICT_LABELS.delete,
      LINKED_LIST_PREDICT_LABELS["not-found"],
    ]);
  });

  it("names another insert at the head when a value is already in the list", () => {
    const steps = linkedListSteps([insertHead(4), insertHead(1)]);
    expect(steps.map((step) => step.action)).toEqual(["start", "insert-head", "insert-head"]);
    expect(steps[2]?.values).toEqual([1, 4]);
    expect(steps[2]?.index).toBe(0);
    expect(questionAt(steps, 1).correctId).toBe("insert-head");
  });

  it("names an insert at the tail", () => {
    const steps = linkedListSteps([insertHead(4), insertTail(9)]);
    expect(steps[2]?.action).toBe("insert-tail");
    expect(steps[2]?.value).toBe(9);
    expect(steps[2]?.index).toBe(1);
    expect(steps[2]?.values).toEqual([4, 9]);
    expect(questionAt(steps, 1).correctId).toBe("insert-tail");
  });

  it("names a search that finds the first match", () => {
    const steps = linkedListSteps([insertHead(4), insertTail(9), search(9)]);
    expect(steps[3]?.action).toBe("search");
    expect(steps[3]?.value).toBe(9);
    expect(steps[3]?.index).toBe(1);
    expect(steps[3]?.values).toEqual([4, 9]);
    expect(questionAt(steps, 2).correctId).toBe("search");
  });

  it("names a delete that removes the first match", () => {
    const steps = linkedListSteps([insertHead(1), insertTail(9), insertTail(1), remove(1)]);
    const before = steps.findIndex((step) => step.action === "insert-tail" && step.value === 1);
    expect(before).toBeGreaterThan(0);
    expect(steps[before + 1]?.action).toBe("delete");
    expect(steps[before + 1]?.value).toBe(1);
    expect(steps[before + 1]?.index).toBe(0);
    expect(steps[before + 1]?.values).toEqual([9, 1]);
    expect(questionAt(steps, before).correctId).toBe("delete");
  });

  it("names a later delete after one delete has left a new head", () => {
    const steps = linkedListSteps([remove(1), remove(4)], [1, 4, 9]);
    expect(steps.map((step) => step.action)).toEqual(["start", "delete", "delete"]);
    expect(steps[1]?.values).toEqual([4, 9]);
    expect(steps[2]?.values).toEqual([9]);
    expect(questionAt(steps, 0).correctId).toBe("delete");
    expect(questionAt(steps, 1).correctId).toBe("delete");
  });

  it("names an insert at the tail after a search that leaves the list unchanged", () => {
    const steps = linkedListSteps([search(4), insertTail(2)], [4, 9]);
    expect(steps.map((step) => step.action)).toEqual(["start", "search", "insert-tail"]);
    expect(steps[1]?.values).toEqual([4, 9]);
    expect(steps[2]?.values).toEqual([4, 9, 2]);
    expect(questionAt(steps, 1).correctId).toBe("insert-tail");
  });

  it("names a miss when search or delete does not find the value", () => {
    const missedSearch = linkedListSteps([search(7)]);
    expect(missedSearch.map((step) => step.action)).toEqual(["start", "not-found"]);
    expect(missedSearch[1]?.operation).toEqual({ op: "search", value: 7 });
    expect(questionAt(missedSearch, 0).correctId).toBe("not-found");

    const missedDelete = linkedListSteps([remove(7)]);
    expect(missedDelete.map((step) => step.action)).toEqual(["start", "not-found"]);
    expect(missedDelete[1]?.operation).toEqual({ op: "delete", value: 7 });
    expect(questionAt(missedDelete, 0).correctId).toBe("not-found");

    const emptied = linkedListSteps([remove(4), remove(4)], [4]);
    expect(emptied.map((step) => step.action)).toEqual(["start", "delete", "not-found"]);
    expect(emptied[2]?.operation).toEqual({ op: "delete", value: 4 });
    expect(emptied[2]?.values).toEqual([]);
    expect(questionAt(emptied, 1).correctId).toBe("not-found");

    const emptySearch = linkedListSteps([search(7), remove(3)], []);
    expect(emptySearch.map((step) => step.action)).toEqual(["start", "not-found", "not-found"]);
    expect(emptySearch[1]?.operation).toEqual({ op: "search", value: 7 });
    expect(emptySearch[2]?.operation).toEqual({ op: "delete", value: 3 });
    expect(questionAt(emptySearch, 0).correctId).toBe("not-found");
    expect(questionAt(emptySearch, 1).correctId).toBe("not-found");
  });

  it("asks nothing once the trace has finished", () => {
    const steps = linkedListSteps([search(4)], [4]);
    expect(steps.map((step) => step.action)).toEqual(["start", "search"]);
    expect(questionAt(steps, 0).correctId).toBe("search");
    expect(buildLinkedListQuestion(steps, steps.length - 1)).toBeNull();
    expect(buildLinkedListQuestion(steps, steps.length)).toBeNull();
    expect(buildLinkedListQuestion(linkedListSteps([]), 0)).toBeNull();
    expect(buildLinkedListQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { operations: readonly LinkedListOperation[]; initial?: readonly number[] }[] =
      [
        { operations: [] },
        { operations: [insertHead(4)] },
        {
          operations: [
            insertHead(4),
            insertTail(9),
            insertHead(1),
            search(9),
            search(7),
            remove(1),
            remove(9),
            remove(4),
          ],
        },
        { operations: [search(9), remove(9)], initial: [1, 9, 4] },
        { operations: [remove(4), insertTail(2)], initial: [4, 9] },
        { operations: [remove(4), remove(4)], initial: [4] },
        { operations: [search(7)] },
        { operations: [remove(7)] },
        { operations: [search(7), remove(3)] },
        { operations: [insertTail(1), search(1), remove(1), remove(1)], initial: [3] },
        { operations: [remove(8), search(5), insertHead(0), remove(0)], initial: [8, 5] },
      ];

    for (const sample of samples) {
      const steps = linkedListSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildLinkedListQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...LINKED_LIST_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "start")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = linkedListSteps([insertHead(4)]);
    const first = buildLinkedListQuestion(steps, 0, createPredictRandom(42));
    const second = buildLinkedListQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildLinkedListQuestion(steps, 0, { next: () => 0 });
    const stay = buildLinkedListQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("insert-head");
    expect(zeros?.correctId).toBe("insert-head");
    expect(stay?.correctId).toBe("insert-head");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "search",
      "delete",
      "not-found",
      "insert-tail",
      "insert-head",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "insert-head",
      "insert-tail",
      "search",
      "delete",
      "not-found",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = linkedListSteps([insertHead(4)]);
    expect(() => buildLinkedListQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildLinkedListQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkLinkedListAnswer", () => {
  it("accepts only the correct offered action", () => {
    const steps = linkedListSteps([insertHead(4), insertTail(9), search(9), remove(4)]);
    const deleteQuestion = questionAt(
      steps,
      steps.findIndex((step) => step.action === "search"),
    );
    expect(deleteQuestion.correctId).toBe("delete");
    expect(checkLinkedListAnswer(deleteQuestion, "delete")).toBe(true);
    expect(checkLinkedListAnswer(deleteQuestion, "insert-head")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "insert-tail")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "search")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "not-found")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "start")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "enqueue")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "push")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "done")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "finish")).toBe(false);
    expect(checkLinkedListAnswer(deleteQuestion, "")).toBe(false);

    const finished = linkedListSteps([search(4)], [4]);
    const finish = questionAt(finished, finished.length - 2);
    expect(finish.correctId).toBe("search");
    expect(checkLinkedListAnswer(finish, "search")).toBe(true);
    expect(checkLinkedListAnswer(finish, "delete")).toBe(false);
    expect(checkLinkedListAnswer(finish, "insert-head")).toBe(false);
    expect(checkLinkedListAnswer(finish, "not-found")).toBe(false);

    const emptied = linkedListSteps([search(7)], []);
    const miss = questionAt(emptied, 0);
    expect(miss.correctId).toBe("not-found");
    expect(checkLinkedListAnswer(miss, "not-found")).toBe(true);
    expect(checkLinkedListAnswer(miss, "search")).toBe(false);
    expect(checkLinkedListAnswer(miss, "delete")).toBe(false);
  });

  it("rejects every distractor on an insert, a search, a delete, and a miss", () => {
    const samples: { operations: readonly LinkedListOperation[]; initial?: readonly number[] }[] =
      [
        {
          operations: [
            insertHead(4),
            insertTail(9),
            insertHead(1),
            search(9),
            search(7),
            remove(1),
            remove(9),
            remove(4),
          ],
        },
        { operations: [search(9), remove(9)], initial: [1, 9, 4] },
        { operations: [remove(4), remove(4), search(1)] },
      ];
    for (const sample of samples) {
      const steps = linkedListSteps(sample.operations, sample.initial ?? []);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkLinkedListAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkLinkedListAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
