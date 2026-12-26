import { describe, expect, it } from "vitest";
import {
  topologicalSortSteps,
  type TopologicalSortDegree,
  type TopologicalSortEdge,
  type TopologicalSortStep,
} from "./topological-sort.ts";

function outline(steps: readonly TopologicalSortStep[]) {
  return steps.map((current) => ({
    action: current.action,
    node: current.node,
    from: current.from,
    inDegree: current.inDegree,
    degrees: current.degrees.map(degreeOf),
    queue: [...current.queue],
    order: [...current.order],
    remaining: [...current.remaining],
    message: current.message,
  }));
}

function degreeOf(entry: TopologicalSortDegree) {
  return { node: entry.node, inDegree: entry.inDegree };
}

function degree(node: string, inDegree: number): TopologicalSortDegree {
  return { node, inDegree };
}

function edge(from: string, to: string): TopologicalSortEdge {
  return [from, to];
}

function row(
  action: TopologicalSortStep["action"],
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
  message: string,
) {
  return {
    action,
    node,
    from,
    inDegree,
    degrees: degrees.map(degreeOf),
    queue: [...queue],
    order: [...order],
    remaining: [...remaining],
    message,
  };
}

function incoming(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const node of nodes) counts.set(node, 0);
  for (const edge of edges) {
    const current = counts.get(edge[1]);
    if (current === undefined) throw new Error("Missing a node.");
    counts.set(edge[1], current + 1);
  }
  return counts;
}

function neighbors(edges: readonly TopologicalSortEdge[], from: string): string[] {
  return edges.filter((item) => item[0] === from).map((item) => item[1]);
}

/**
 * The ready queue stays first-in, first-out. Opening zeros follow the node
 * list. Later neighbors join when their in-degree reaches 0, in edge order.
 */
function expectSort(
  steps: readonly TopologicalSortStep[],
  sourceNodes: readonly string[],
  sourceEdges: readonly TopologicalSortEdge[],
): void {
  expect(steps.length).toBeGreaterThan(0);
  const opening = steps[0];
  if (opening === undefined) throw new Error("Missing the first step.");
  expect(opening.action).toBe("degrees");
  expect(opening.node).toBeNull();
  expect(opening.from).toBeNull();
  expect(opening.inDegree).toBeNull();
  expect(opening.queue).toEqual([]);
  expect(opening.order).toEqual([]);
  expect(opening.remaining).toEqual([...sourceNodes]);
  expect(opening.nodes).toEqual([...sourceNodes]);
  expect(opening.edges).toEqual(sourceEdges.map((item) => [item[0], item[1]]));

  const startCounts = incoming(sourceNodes, sourceEdges);
  expect(opening.degrees).toEqual(
    sourceNodes.map((node) => degree(node, startCounts.get(node) ?? -1)),
  );

  const ready = steps[1];
  if (ready === undefined) throw new Error("Missing the ready step.");
  expect(ready.action).toBe("ready");
  expect(ready.queue).toEqual(sourceNodes.filter((node) => startCounts.get(node) === 0));
  expect(ready.order).toEqual([]);

  const live = new Map(startCounts);
  const queue: string[] = [...ready.queue];
  const order: string[] = [];
  let last: string | null = null;

  for (let index = 0; index < steps.length; index += 1) {
    const current = steps[index];
    if (current === undefined) throw new Error("Missing a step.");
    expect(current.nodes).toBe(opening.nodes);
    expect(current.edges).toBe(opening.edges);
    expect(current.nodes).toEqual([...sourceNodes]);
    expect(current.message.length).toBeGreaterThan(0);
    expect(Object.isFrozen(current.nodes)).toBe(true);
    expect(Object.isFrozen(current.edges)).toBe(true);
    expect(Object.isFrozen(current.degrees)).toBe(true);
    expect(Object.isFrozen(current.queue)).toBe(true);
    expect(Object.isFrozen(current.order)).toBe(true);
    expect(Object.isFrozen(current.remaining)).toBe(true);
    for (const item of current.edges) expect(Object.isFrozen(item)).toBe(true);
    for (const item of current.degrees) expect(Object.isFrozen(item)).toBe(true);

    expect(current.degrees.map((entry) => entry.node)).toEqual([...sourceNodes]);
    expect(current.remaining).toEqual(sourceNodes.filter((node) => !current.order.includes(node)));
    expect(new Set(current.queue).size).toBe(current.queue.length);
    expect(new Set(current.order).size).toBe(current.order.length);
    for (const node of current.queue) {
      expect(current.order.includes(node)).toBe(false);
      expect(current.degrees.find((entry) => entry.node === node)?.inDegree).toBe(0);
    }

    if (index === 0) continue;
    if (index === 1) {
      expect(current.degrees).toEqual(opening.degrees);
      continue;
    }

    if (current.action === "dequeue") {
      const front = queue.shift();
      expect(front).toBeDefined();
      expect(current.node).toBe(front);
      expect(current.from).toBeNull();
      expect(current.inDegree).toBeNull();
      order.push(front ?? "");
      last = front ?? null;
      expect(current.queue).toEqual(queue);
      expect(current.order).toEqual(order);
      continue;
    }

    if (current.action === "decrement") {
      expect(last).not.toBeNull();
      expect(current.from).toBe(last);
      expect(current.node).not.toBeNull();
      const neighbor = current.node ?? "";
      expect(neighbors(sourceEdges, last ?? "")).toContain(neighbor);
      const next = (live.get(neighbor) ?? 0) - 1;
      live.set(neighbor, next);
      expect(current.inDegree).toBe(next);
      expect(current.degrees.find((entry) => entry.node === neighbor)?.inDegree).toBe(next);
      expect(current.queue).toEqual(queue);
      expect(current.order).toEqual(order);
      continue;
    }

    if (current.action === "enqueue") {
      expect(last).not.toBeNull();
      expect(current.from).toBe(last);
      expect(current.node).not.toBeNull();
      expect(current.inDegree).toBe(0);
      const neighbor = current.node ?? "";
      expect(live.get(neighbor)).toBe(0);
      queue.push(neighbor);
      expect(current.queue).toEqual(queue);
      expect(current.order).toEqual(order);
      continue;
    }

    if (current.action === "done") {
      expect(index).toBe(steps.length - 1);
      expect(queue).toEqual([]);
      expect(order).toHaveLength(sourceNodes.length);
      expect(current.order).toEqual(order);
      expect(current.remaining).toEqual([]);
      expect(current.queue).toEqual([]);
      assertTopological(current.order, sourceEdges);
      continue;
    }

    if (current.action === "cycle") {
      expect(index).toBe(steps.length - 1);
      expect(queue).toEqual([]);
      expect(current.queue).toEqual([]);
      expect(current.order).toEqual(order);
      expect(current.remaining.length).toBeGreaterThan(0);
      expect(current.remaining).toEqual(sourceNodes.filter((node) => !order.includes(node)));
      for (const node of current.remaining) {
        expect(current.degrees.find((entry) => entry.node === node)?.inDegree).toBeGreaterThan(0);
      }
      continue;
    }

    throw new Error(`Unexpected action ${current.action}.`);
  }

  const ending = steps.at(-1);
  expect(ending?.action === "done" || ending?.action === "cycle").toBe(true);
}

function assertTopological(order: readonly string[], edges: readonly TopologicalSortEdge[]): void {
  const place = new Map(order.map((node, index) => [node, index]));
  for (const item of edges) {
    const from = place.get(item[0]);
    const to = place.get(item[1]);
    expect(from).toBeDefined();
    expect(to).toBeDefined();
    expect(from ?? 0).toBeLessThan(to ?? 0);
  }
}

describe("topologicalSortSteps", () => {
  it("orders a linear chain from the only source", () => {
    const nodes = ["A", "B", "C"];
    const edges = [edge("A", "B"), edge("B", "C")];
    const steps = topologicalSortSteps(nodes, edges);
    expect(outline(steps)).toEqual([
      row(
        "degrees",
        null,
        null,
        null,
        [degree("A", 0), degree("B", 1), degree("C", 1)],
        [],
        [],
        ["A", "B", "C"],
        "Count the in-degree of each node: A 0, B 1, C 1. The queue is empty, and the order is empty.",
      ),
      row(
        "ready",
        null,
        null,
        null,
        [degree("A", 0), degree("B", 1), degree("C", 1)],
        ["A"],
        [],
        ["A", "B", "C"],
        "Enqueue every node with in-degree 0: A. The queue is A, and the order is empty.",
      ),
      row(
        "dequeue",
        "A",
        null,
        null,
        [degree("A", 0), degree("B", 1), degree("C", 1)],
        [],
        ["A"],
        ["B", "C"],
        "Dequeue A and append it to the order. The queue is empty, and the order is A.",
      ),
      row(
        "decrement",
        "B",
        "A",
        0,
        [degree("A", 0), degree("B", 0), degree("C", 1)],
        [],
        ["A"],
        ["B", "C"],
        "Decrement B to in-degree 0. The queue is empty, and the order is A.",
      ),
      row(
        "enqueue",
        "B",
        "A",
        0,
        [degree("A", 0), degree("B", 0), degree("C", 1)],
        ["B"],
        ["A"],
        ["B", "C"],
        "Enqueue B. Its in-degree is 0. The queue is B, and the order is A.",
      ),
      row(
        "dequeue",
        "B",
        null,
        null,
        [degree("A", 0), degree("B", 0), degree("C", 1)],
        [],
        ["A", "B"],
        ["C"],
        "Dequeue B and append it to the order. The queue is empty, and the order is A, B.",
      ),
      row(
        "decrement",
        "C",
        "B",
        0,
        [degree("A", 0), degree("B", 0), degree("C", 0)],
        [],
        ["A", "B"],
        ["C"],
        "Decrement C to in-degree 0. The queue is empty, and the order is A, B.",
      ),
      row(
        "enqueue",
        "C",
        "B",
        0,
        [degree("A", 0), degree("B", 0), degree("C", 0)],
        ["C"],
        ["A", "B"],
        ["C"],
        "Enqueue C. Its in-degree is 0. The queue is C, and the order is A, B.",
      ),
      row(
        "dequeue",
        "C",
        null,
        null,
        [degree("A", 0), degree("B", 0), degree("C", 0)],
        [],
        ["A", "B", "C"],
        [],
        "Dequeue C and append it to the order. The queue is empty, and the order is A, B, C.",
      ),
      row(
        "done",
        null,
        null,
        null,
        [degree("A", 0), degree("B", 0), degree("C", 0)],
        [],
        ["A", "B", "C"],
        [],
        "Every node is in the order: A, B, C.",
      ),
    ]);
    expectSort(steps, nodes, edges);
  });

  it("orders a diamond after both sides of the branch", () => {
    const nodes = ["A", "B", "C", "D"];
    const edges = [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D")];
    const steps = topologicalSortSteps(nodes, edges);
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
    expect(steps[1]?.queue).toEqual(["A"]);
    expect(steps.filter((step) => step.action === "enqueue").map((step) => step.node)).toEqual([
      "B",
      "C",
      "D",
    ]);
    const firstD = steps.find((step) => step.action === "decrement" && step.node === "D");
    const secondD = steps.filter((step) => step.action === "decrement" && step.node === "D");
    expect(firstD?.inDegree).toBe(1);
    expect(secondD.map((step) => step.inDegree)).toEqual([1, 0]);
    expect(steps.at(-1)?.order).toEqual(["A", "B", "C", "D"]);
    expect(steps.at(-1)?.message).toBe("Every node is in the order: A, B, C, D.");
    expectSort(steps, nodes, edges);
  });

  it("orders a branching graph by visiting outgoing edges in the order they were given", () => {
    const nodes = ["A", "B", "C", "D"];
    const edges = [edge("A", "C"), edge("A", "B"), edge("B", "D"), edge("C", "D")];
    const steps = topologicalSortSteps(nodes, edges);
    expect(steps.filter((step) => step.action === "decrement").map((step) => step.node)).toEqual([
      "C",
      "B",
      "D",
      "D",
    ]);
    expect(steps.at(-1)?.order).toEqual(["A", "C", "B", "D"]);
    expectSort(steps, nodes, edges);
  });

  it("orders disconnected components from the opening ready queue", () => {
    const nodes = ["A", "B", "C", "D"];
    const edges = [edge("A", "B"), edge("C", "D")];
    const steps = topologicalSortSteps(nodes, edges);
    expect(steps[1]?.queue).toEqual(["A", "C"]);
    expect(steps.filter((step) => step.action === "dequeue").map((step) => step.node)).toEqual([
      "A",
      "C",
      "B",
      "D",
    ]);
    expect(steps.at(-1)?.order).toEqual(["A", "C", "B", "D"]);
    expectSort(steps, nodes, edges);

    const isolated = topologicalSortSteps(["C", "A", "B"], []);
    expect(isolated[1]?.queue).toEqual(["C", "A", "B"]);
    expect(isolated.at(-1)?.order).toEqual(["C", "A", "B"]);
    expect(isolated.some((step) => step.action === "decrement")).toBe(false);
    expectSort(isolated, ["C", "A", "B"], []);
  });

  it("breaks ties by the node list, then by the ready queue", () => {
    const listed = topologicalSortSteps(["C", "A", "B"], [edge("A", "B"), edge("C", "B")]);
    expect(listed[0]?.degrees).toEqual([degree("C", 0), degree("A", 0), degree("B", 2)]);
    expect(listed[1]?.queue).toEqual(["C", "A"]);
    expect(listed.at(-1)?.order).toEqual(["C", "A", "B"]);
    expectSort(listed, ["C", "A", "B"], [edge("A", "B"), edge("C", "B")]);

    const reversed = topologicalSortSteps(["A", "C", "B"], [edge("C", "B"), edge("A", "B")]);
    expect(reversed[1]?.queue).toEqual(["A", "C"]);
    expect(reversed.at(-1)?.order).toEqual(["A", "C", "B"]);
    expectSort(reversed, ["A", "C", "B"], [edge("C", "B"), edge("A", "B")]);
  });

  it("reports a full cycle when no node starts with in-degree 0", () => {
    const nodes = ["A", "B", "C"];
    const edges = [edge("A", "B"), edge("B", "C"), edge("C", "A")];
    const steps = topologicalSortSteps(nodes, edges);
    expect(outline(steps)).toEqual([
      row(
        "degrees",
        null,
        null,
        null,
        [degree("A", 1), degree("B", 1), degree("C", 1)],
        [],
        [],
        ["A", "B", "C"],
        "Count the in-degree of each node: A 1, B 1, C 1. The queue is empty, and the order is empty.",
      ),
      row(
        "ready",
        null,
        null,
        null,
        [degree("A", 1), degree("B", 1), degree("C", 1)],
        [],
        [],
        ["A", "B", "C"],
        "No node has in-degree 0. The queue is empty, and the order is empty.",
      ),
      row(
        "cycle",
        null,
        null,
        null,
        [degree("A", 1), degree("B", 1), degree("C", 1)],
        [],
        [],
        ["A", "B", "C"],
        "The queue is empty, and A, B, C still have in-degree above 0. Those remaining nodes form a cycle. The order so far is empty.",
      ),
    ]);
    expectSort(steps, nodes, edges);
  });

  it("reports a cycle after a valid prefix, and names the remaining nodes", () => {
    const nodes = ["A", "B", "C", "D"];
    const edges = [edge("A", "B"), edge("B", "C"), edge("C", "B")];
    const steps = topologicalSortSteps(nodes, edges);
    expect(steps[1]?.queue).toEqual(["A", "D"]);
    expect(steps.filter((step) => step.action === "dequeue").map((step) => step.node)).toEqual([
      "A",
      "D",
    ]);
    expect(steps.at(-1)?.action).toBe("cycle");
    expect(steps.at(-1)?.order).toEqual(["A", "D"]);
    expect(steps.at(-1)?.remaining).toEqual(["B", "C"]);
    expect(steps.at(-1)?.degrees).toEqual([
      degree("A", 0),
      degree("B", 1),
      degree("C", 1),
      degree("D", 0),
    ]);
    expect(steps.at(-1)?.message).toBe(
      "The queue is empty, and B, C still have in-degree above 0. Those remaining nodes form a cycle. The order so far is A, D.",
    );
    expectSort(steps, nodes, edges);

    const twoCycle = topologicalSortSteps(["P", "Q", "R"], [edge("P", "Q"), edge("Q", "R"), edge("R", "Q")]);
    expect(twoCycle.at(-1)?.action).toBe("cycle");
    expect(twoCycle.at(-1)?.order).toEqual(["P"]);
    expect(twoCycle.at(-1)?.remaining).toEqual(["Q", "R"]);
    expectSort(twoCycle, ["P", "Q", "R"], [edge("P", "Q"), edge("Q", "R"), edge("R", "Q")]);
  });

  it("finishes an empty graph and a single node", () => {
    const empty = topologicalSortSteps([], []);
    expect(outline(empty)).toEqual([
      row(
        "degrees",
        null,
        null,
        null,
        [],
        [],
        [],
        [],
        "Count the in-degree of each node: none. The queue is empty, and the order is empty.",
      ),
      row(
        "ready",
        null,
        null,
        null,
        [],
        [],
        [],
        [],
        "No node has in-degree 0. The queue is empty, and the order is empty.",
      ),
      row(
        "done",
        null,
        null,
        null,
        [],
        [],
        [],
        [],
        "There are no nodes, so the order is empty.",
      ),
    ]);
    expectSort(empty, [], []);

    const single = topologicalSortSteps(["A"], []);
    expect(single.map((step) => step.action)).toEqual(["degrees", "ready", "dequeue", "done"]);
    expect(single.at(-1)?.order).toEqual(["A"]);
    expectSort(single, ["A"], []);
  });

  it("does not mutate the nodes or the edges, and freezes every snapshot", () => {
    const nodes = ["A", "B", "C"];
    const first = edge("A", "B") as [string, string];
    const second = edge("B", "C") as [string, string];
    const edges: TopologicalSortEdge[] = [first, second];
    const steps = topologicalSortSteps(nodes, edges);

    nodes[0] = "Z";
    nodes.push("D");
    first[0] = "Q";
    first[1] = "Q";
    edges.push(edge("C", "A"));
    second[1] = "A";

    expect(steps[0]?.nodes).toEqual(["A", "B", "C"]);
    expect(steps[0]?.edges).toEqual([
      ["A", "B"],
      ["B", "C"],
    ]);
    expect(steps[0]?.nodes).not.toBe(nodes);
    expect(steps[0]?.edges).not.toBe(edges);
    expect(steps[0]?.edges[0]).not.toBe(first);
    expect(steps.at(-1)?.order).toEqual(["A", "B", "C"]);
    expect(steps.at(-1)?.message).toBe("Every node is in the order: A, B, C.");

    expect(Object.isFrozen(steps[0]?.nodes)).toBe(true);
    expect(Object.isFrozen(steps[0]?.edges)).toBe(true);
    expect(Object.isFrozen(steps[0]?.edges[0])).toBe(true);
    expect(Object.isFrozen(steps[0]?.degrees)).toBe(true);
    expect(Object.isFrozen(steps[0]?.degrees[0])).toBe(true);
    expect(Object.isFrozen(steps[0]?.queue)).toBe(true);
    expect(Object.isFrozen(steps[0]?.order)).toBe(true);
    expect(Object.isFrozen(steps[0]?.remaining)).toBe(true);
    expect(Object.isFrozen(steps.at(-1)?.order)).toBe(true);
    expect(() => {
      (steps[0]?.nodes as string[]).push("D");
    }).toThrow(TypeError);
    expect(() => {
      (steps[0]?.edges as TopologicalSortEdge[]).push(edge("A", "C"));
    }).toThrow(TypeError);
    expect(() => {
      const pair = steps[0]?.edges[0] as [string, string] | undefined;
      if (pair === undefined) throw new Error("Missing an edge.");
      pair[0] = "Z";
    }).toThrow(TypeError);
    expect(() => {
      const entry = steps[0]?.degrees[0] as { inDegree: number } | undefined;
      if (entry === undefined) throw new Error("Missing an in-degree.");
      entry.inDegree = 4;
    }).toThrow(TypeError);
    expect(() => {
      (steps.at(-1)?.order as string[]).pop();
    }).toThrow(TypeError);

    const frozenNodes = Object.freeze(["A", "B"]);
    const frozenEdges = Object.freeze([Object.freeze(["A", "B"] as const)]);
    const frozenSteps = topologicalSortSteps(frozenNodes, frozenEdges);
    expect(frozenSteps.at(-1)?.order).toEqual(["A", "B"]);
    expect(frozenNodes).toEqual(["A", "B"]);
    expect(frozenEdges).toEqual([["A", "B"]]);
    expectSort(frozenSteps, frozenNodes, frozenEdges);
  });

  it("rejects duplicate names, empty names, self-loops, unknown endpoints, and repeated edges", () => {
    expect(() => topologicalSortSteps(null as unknown as readonly string[], [])).toThrow(/list of node labels/);
    expect(() => topologicalSortSteps(["A", ""], [])).toThrow(/non-empty string/);
    expect(() => topologicalSortSteps(["A", 2] as unknown as readonly string[], [])).toThrow(/non-empty string/);
    expect(() => topologicalSortSteps(["A", "A"], [])).toThrow(/unique node labels/);
    expect(() => topologicalSortSteps(["A"], null as unknown as readonly TopologicalSortEdge[])).toThrow(
      /list of directed edges/,
    );
    expect(() => topologicalSortSteps(["A", "B"], [["A"]] as unknown as readonly TopologicalSortEdge[])).toThrow(
      /name two nodes/,
    );
    expect(() =>
      topologicalSortSteps(["A", "B"], [["A", "B", "C"]] as unknown as readonly TopologicalSortEdge[]),
    ).toThrow(/name two nodes/);
    expect(() => topologicalSortSteps(["A", "B"], [["A", ""]] as unknown as readonly TopologicalSortEdge[])).toThrow(
      /name two nodes/,
    );
    expect(() =>
      topologicalSortSteps(["A", "B"], [["A", 1]] as unknown as readonly TopologicalSortEdge[]),
    ).toThrow(/name two nodes/);
    expect(() => topologicalSortSteps(["A"], [edge("A", "B")])).toThrow(/known node/);
    expect(() => topologicalSortSteps(["A"], [edge("B", "A")])).toThrow(/known node/);
    expect(() => topologicalSortSteps(["A"], [edge("A", "A")])).toThrow(/self-loops/);
    expect(() => topologicalSortSteps(["A", "B"], [edge("A", "B"), edge("A", "B")])).toThrow(/unique directed edges/);
    expect(() => topologicalSortSteps(["A", "B"], [edge("A", "B"), edge("B", "A")])).not.toThrow();
    expect(() => topologicalSortSteps(["A"], [])).not.toThrow();
    expect(() => topologicalSortSteps([], [])).not.toThrow();
  });
});
