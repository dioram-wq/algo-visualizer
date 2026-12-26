import { describe, expect, it } from "vitest";
import {
  topologicalSortSteps,
  type TopologicalSortEdge,
  type TopologicalSortStep,
} from "./algorithms/topological-sort.ts";
import {
  buildTopologicalSortQuestion,
  checkTopologicalSortAnswer,
  TOPOLOGICAL_SORT_PREDICT_KINDS,
  TOPOLOGICAL_SORT_PREDICT_LABELS,
  TOPOLOGICAL_SORT_PREDICT_PROMPT,
} from "./topological-sort-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";

function edge(from: string, to: string): TopologicalSortEdge {
  return [from, to];
}

function questionAt(steps: readonly TopologicalSortStep[], index: number): PredictQuestion {
  const question = buildTopologicalSortQuestion(steps, index);
  expect(question).not.toBeNull();
  if (!question) throw new Error("Expected a topological sort question.");
  return question;
}

describe("buildTopologicalSortQuestion", () => {
  it("asks whether the next step enqueues the ready nodes, dequeues, decrements, enqueues a neighbor, finishes, or reports a cycle", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    const question = questionAt(steps, 0);

    expect(steps[1]?.action).toBe("ready");
    expect(question.prompt).toBe(TOPOLOGICAL_SORT_PREDICT_PROMPT);
    expect(question.correctId).toBe("ready");
    expect(question.options.map((option) => option.id)).toEqual([
      "ready",
      "dequeue",
      "decrement",
      "enqueue",
      "done",
      "cycle",
    ]);
    expect(question.options.map((option) => option.label)).toEqual([
      TOPOLOGICAL_SORT_PREDICT_LABELS.ready,
      TOPOLOGICAL_SORT_PREDICT_LABELS.dequeue,
      TOPOLOGICAL_SORT_PREDICT_LABELS.decrement,
      TOPOLOGICAL_SORT_PREDICT_LABELS.enqueue,
      TOPOLOGICAL_SORT_PREDICT_LABELS.done,
      TOPOLOGICAL_SORT_PREDICT_LABELS.cycle,
    ]);
  });

  it("names a dequeue after the opening ready queue", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    expect(steps[1]?.action).toBe("ready");
    expect(steps[1]?.queue).toEqual(["A"]);
    expect(steps[2]?.action).toBe("dequeue");
    expect(steps[2]?.node).toBe("A");
    expect(questionAt(steps, 1).correctId).toBe("dequeue");
  });

  it("names a decrement after a dequeue that still has an outgoing neighbor", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    expect(steps[2]?.action).toBe("dequeue");
    expect(steps[2]?.node).toBe("A");
    expect(steps[3]?.action).toBe("decrement");
    expect(steps[3]?.node).toBe("B");
    expect(steps[3]?.from).toBe("A");
    expect(questionAt(steps, 2).correctId).toBe("decrement");
  });

  it("names an enqueue when a decrement brings a neighbor to in-degree 0", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    expect(steps[3]?.action).toBe("decrement");
    expect(steps[3]?.inDegree).toBe(0);
    expect(steps[4]?.action).toBe("enqueue");
    expect(steps[4]?.node).toBe("B");
    expect(questionAt(steps, 3).correctId).toBe("enqueue");
  });

  it("names another dequeue when a neighbor still has incoming edges", () => {
    const steps = topologicalSortSteps(
      ["A", "B", "C", "D"],
      [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D")],
    );
    expect(steps.map((step) => step.action)).toEqual([
      "degrees",
      "ready",
      "dequeue",
      "decrement",
      "enqueue",
      "decrement",
      "enqueue",
      "dequeue",
      "decrement",
      "dequeue",
      "decrement",
      "enqueue",
      "dequeue",
      "done",
    ]);
    expect(steps[8]?.action).toBe("decrement");
    expect(steps[8]?.node).toBe("D");
    expect(steps[8]?.inDegree).toBe(1);
    expect(steps[9]?.action).toBe("dequeue");
    expect(steps[9]?.node).toBe("C");
    expect(questionAt(steps, 8).correctId).toBe("dequeue");
  });

  it("names another decrement while more outgoing neighbors remain", () => {
    const steps = topologicalSortSteps(
      ["A", "B", "C", "D"],
      [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D")],
    );
    expect(steps[4]?.action).toBe("enqueue");
    expect(steps[4]?.node).toBe("B");
    expect(steps[5]?.action).toBe("decrement");
    expect(steps[5]?.node).toBe("C");
    expect(questionAt(steps, 4).correctId).toBe("decrement");
  });

  it("names a finished order when the last node is dequeued", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    expect(steps.at(-2)?.action).toBe("dequeue");
    expect(steps.at(-2)?.node).toBe("C");
    expect(steps.at(-1)?.action).toBe("done");
    expect(steps.at(-1)?.order).toEqual(["A", "B", "C"]);
    expect(questionAt(steps, steps.length - 2).correctId).toBe("done");
  });

  it("names a finished order on an empty graph and a single node", () => {
    const empty = topologicalSortSteps([], []);
    expect(empty.map((step) => step.action)).toEqual(["degrees", "ready", "done"]);
    expect(questionAt(empty, 0).correctId).toBe("ready");
    expect(questionAt(empty, 1).correctId).toBe("done");

    const single = topologicalSortSteps(["A"], []);
    expect(single.map((step) => step.action)).toEqual(["degrees", "ready", "dequeue", "done"]);
    expect(questionAt(single, 2).correctId).toBe("done");
    expect(single.at(-1)?.order).toEqual(["A"]);
  });

  it("names a cycle when no node starts with in-degree 0", () => {
    const steps = topologicalSortSteps(
      ["A", "B", "C"],
      [edge("A", "B"), edge("B", "C"), edge("C", "A")],
    );
    expect(steps.map((step) => step.action)).toEqual(["degrees", "ready", "cycle"]);
    expect(steps[1]?.queue).toEqual([]);
    expect(questionAt(steps, 0).correctId).toBe("ready");
    expect(questionAt(steps, 1).correctId).toBe("cycle");
    expect(steps.at(-1)?.remaining).toEqual(["A", "B", "C"]);
  });

  it("names a cycle after a valid prefix leaves leftover nodes", () => {
    const steps = topologicalSortSteps(
      ["A", "B", "C", "D"],
      [edge("A", "B"), edge("B", "C"), edge("C", "B")],
    );
    expect(steps.map((step) => step.action)).toEqual([
      "degrees",
      "ready",
      "dequeue",
      "decrement",
      "dequeue",
      "cycle",
    ]);
    expect(steps[3]?.action).toBe("decrement");
    expect(steps[3]?.inDegree).toBe(1);
    expect(questionAt(steps, 3).correctId).toBe("dequeue");
    expect(questionAt(steps, 4).correctId).toBe("cycle");
    expect(steps.at(-1)?.order).toEqual(["A", "D"]);
    expect(steps.at(-1)?.remaining).toEqual(["B", "C"]);
  });

  it("asks nothing once the trace has finished", () => {
    const done = topologicalSortSteps(["A"], []);
    expect(questionAt(done, done.length - 2).correctId).toBe("done");
    expect(buildTopologicalSortQuestion(done, done.length - 1)).toBeNull();
    expect(buildTopologicalSortQuestion(done, done.length)).toBeNull();

    const cycle = topologicalSortSteps(
      ["A", "B", "C"],
      [edge("A", "B"), edge("B", "C"), edge("C", "A")],
    );
    expect(cycle.at(-1)?.action).toBe("cycle");
    expect(buildTopologicalSortQuestion(cycle, cycle.length - 1)).toBeNull();
    expect(buildTopologicalSortQuestion([], 0)).toBeNull();
  });

  it("matches the generator's next action on every step that has one", () => {
    const samples: { nodes: readonly string[]; edges: readonly TopologicalSortEdge[] }[] = [
      { nodes: ["A", "B", "C"], edges: [edge("A", "B"), edge("B", "C")] },
      {
        nodes: ["A", "B", "C", "D"],
        edges: [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D")],
      },
      {
        nodes: ["A", "B", "C", "D"],
        edges: [edge("A", "C"), edge("A", "B"), edge("B", "D"), edge("C", "D")],
      },
      { nodes: ["A", "B", "C", "D"], edges: [edge("A", "B"), edge("C", "D")] },
      { nodes: ["C", "A", "B"], edges: [] },
      { nodes: ["C", "A", "B"], edges: [edge("A", "B"), edge("C", "B")] },
      { nodes: ["A", "B", "C"], edges: [edge("A", "B"), edge("B", "C"), edge("C", "A")] },
      { nodes: ["A", "B", "C", "D"], edges: [edge("A", "B"), edge("B", "C"), edge("C", "B")] },
      { nodes: ["P", "Q", "R"], edges: [edge("P", "Q"), edge("Q", "R"), edge("R", "Q")] },
      { nodes: [], edges: [] },
      { nodes: ["A"], edges: [] },
      {
        nodes: ["A", "B", "C", "D", "E"],
        edges: [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D"), edge("D", "E")],
      },
    ];

    for (const sample of samples) {
      const steps = topologicalSortSteps(sample.nodes, sample.edges);
      for (let index = 0; index < steps.length; index += 1) {
        const question = buildTopologicalSortQuestion(steps, index);
        const next = steps[index + 1];
        if (!next) {
          expect(question).toBeNull();
          continue;
        }
        expect(question?.correctId).toBe(next.action);
        expect(question?.options.map((option) => option.id).sort()).toEqual(
          [...TOPOLOGICAL_SORT_PREDICT_KINDS].sort(),
        );
        expect(question?.options.some((option) => option.id === "degrees")).toBe(false);
      }
    }
  });

  it("repeats the same options for one seed and changes them for another draw", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    const first = buildTopologicalSortQuestion(steps, 0, createPredictRandom(42));
    const second = buildTopologicalSortQuestion(steps, 0, createPredictRandom(42));
    const zeros = buildTopologicalSortQuestion(steps, 0, { next: () => 0 });
    const stay = buildTopologicalSortQuestion(steps, 0, { next: () => 0.999 });

    expect(first).toEqual(second);
    expect(first?.correctId).toBe("ready");
    expect(zeros?.correctId).toBe("ready");
    expect(stay?.correctId).toBe("ready");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "decrement",
      "enqueue",
      "done",
      "cycle",
      "dequeue",
      "ready",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual([
      "ready",
      "dequeue",
      "decrement",
      "enqueue",
      "done",
      "cycle",
    ]);
  });

  it("rejects an index that cannot name a step", () => {
    const steps = topologicalSortSteps(["A"], []);
    expect(() => buildTopologicalSortQuestion(steps, -1)).toThrow(RangeError);
    expect(() => buildTopologicalSortQuestion(steps, 0.5)).toThrow(RangeError);
  });
});

describe("checkTopologicalSortAnswer", () => {
  it("accepts only the correct offered action", () => {
    const chain = topologicalSortSteps(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    const decrementQuestion = questionAt(chain, 2);
    expect(decrementQuestion.correctId).toBe("decrement");
    expect(checkTopologicalSortAnswer(decrementQuestion, "decrement")).toBe(true);
    expect(checkTopologicalSortAnswer(decrementQuestion, "ready")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "dequeue")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "enqueue")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "done")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "cycle")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "degrees")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "visit")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "found")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "finish")).toBe(false);
    expect(checkTopologicalSortAnswer(decrementQuestion, "")).toBe(false);

    const enqueueQuestion = questionAt(chain, 3);
    expect(enqueueQuestion.correctId).toBe("enqueue");
    expect(checkTopologicalSortAnswer(enqueueQuestion, "enqueue")).toBe(true);
    expect(checkTopologicalSortAnswer(enqueueQuestion, "decrement")).toBe(false);
    expect(checkTopologicalSortAnswer(enqueueQuestion, "dequeue")).toBe(false);

    const done = questionAt(chain, chain.length - 2);
    expect(done.correctId).toBe("done");
    expect(checkTopologicalSortAnswer(done, "done")).toBe(true);
    expect(checkTopologicalSortAnswer(done, "cycle")).toBe(false);
    expect(checkTopologicalSortAnswer(done, "dequeue")).toBe(false);

    const blocked = topologicalSortSteps(
      ["A", "B", "C"],
      [edge("A", "B"), edge("B", "C"), edge("C", "A")],
    );
    const cycle = questionAt(blocked, blocked.length - 2);
    expect(cycle.correctId).toBe("cycle");
    expect(checkTopologicalSortAnswer(cycle, "cycle")).toBe(true);
    expect(checkTopologicalSortAnswer(cycle, "done")).toBe(false);
    expect(checkTopologicalSortAnswer(cycle, "ready")).toBe(false);
    expect(checkTopologicalSortAnswer(cycle, "dequeue")).toBe(false);
  });

  it("rejects every distractor on a chain, a diamond, a full cycle, and a leftover cycle", () => {
    const samples: { nodes: readonly string[]; edges: readonly TopologicalSortEdge[] }[] = [
      { nodes: ["A", "B", "C"], edges: [edge("A", "B"), edge("B", "C")] },
      {
        nodes: ["A", "B", "C", "D"],
        edges: [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D")],
      },
      { nodes: ["A", "B", "C"], edges: [edge("A", "B"), edge("B", "C"), edge("C", "A")] },
      { nodes: ["A", "B", "C", "D"], edges: [edge("A", "B"), edge("B", "C"), edge("C", "B")] },
      { nodes: [], edges: [] },
      { nodes: ["A"], edges: [] },
    ];
    for (const sample of samples) {
      const steps = topologicalSortSteps(sample.nodes, sample.edges);
      for (let index = 0; index < steps.length - 1; index += 1) {
        const question = questionAt(steps, index);
        const next = steps[index + 1];
        expect(next).toBeDefined();
        if (!next) continue;
        expect(checkTopologicalSortAnswer(question, next.action)).toBe(true);
        for (const option of question.options) {
          expect(checkTopologicalSortAnswer(question, option.id)).toBe(option.id === next.action);
        }
      }
    }
  });
});
