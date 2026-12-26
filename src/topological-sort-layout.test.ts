import { describe, expect, it } from "vitest";
import {
  topologicalSortSteps,
  type TopologicalSortEdge,
  type TopologicalSortStep,
} from "./algorithms/topological-sort.ts";
import {
  DEFAULT_DIRECTED_GRAPH,
  EXAMPLE_CYCLE_GRAPH,
  parseDirectedGraph,
} from "./parse-directed-graph.ts";
import {
  GRAPH_COLUMN_GAP,
  GRAPH_NODE_RADIUS,
  GRAPH_PADDING,
  GRAPH_REVERSE_OFFSET,
  GRAPH_ROW_GAP,
  layoutDirectedGraph,
  topologicalSortFrame,
  topologicalSortGraphLabel,
  topologicalSortNodeLabel,
  topologicalSortResultLabel,
} from "./topological-sort-layout.ts";
import { DEFAULT_DIRECTED_GRAPH as VIEW_DEFAULT } from "./topological-sort-view.ts";

function xOf(rank: number): number {
  return GRAPH_PADDING + GRAPH_NODE_RADIUS + rank * GRAPH_COLUMN_GAP;
}

function yOf(row: number): number {
  return GRAPH_PADDING + GRAPH_NODE_RADIUS + row * GRAPH_ROW_GAP;
}

function box(gaps: number, gap: number): number {
  return GRAPH_PADDING * 2 + GRAPH_NODE_RADIUS * 2 + gaps * gap;
}

function edge(from: string, to: string): TopologicalSortEdge {
  return [from, to];
}

describe("layoutDirectedGraph", () => {
  it("returns an empty layout for an empty graph", () => {
    expect(layoutDirectedGraph([], [])).toEqual({ nodes: [], edges: [], width: 0, height: 0 });
  });

  it("places a single node in the padding box", () => {
    const nodes = Object.freeze(["A"]);
    const layout = layoutDirectedGraph(nodes, []);
    expect(layout.nodes).toEqual([{ node: "A", x: xOf(0), y: yOf(0), rank: 0, row: 0 }]);
    expect(layout.edges).toEqual([]);
    expect(layout.width).toBe(box(0, GRAPH_COLUMN_GAP));
    expect(layout.height).toBe(box(0, GRAPH_ROW_GAP));
    expect(nodes).toEqual(["A"]);
    expect(layout.nodes[0]).not.toBe(nodes[0]);
  });

  it("ranks a chain from left to right and keeps the given node order", () => {
    const layout = layoutDirectedGraph(["A", "B", "C"], [edge("A", "B"), edge("B", "C")]);
    expect(layout.nodes.map((node) => [node.node, node.rank, node.row, node.x, node.y])).toEqual([
      ["A", 0, 0, xOf(0), yOf(0)],
      ["B", 1, 0, xOf(1), yOf(0)],
      ["C", 2, 0, xOf(2), yOf(0)],
    ]);
    expect(layout.width).toBe(box(2, GRAPH_COLUMN_GAP));
    expect(layout.height).toBe(box(0, GRAPH_ROW_GAP));
    expect(layout.edges).toHaveLength(2);
    const first = layout.edges[0];
    expect(first?.from).toBe("A");
    expect(first?.to).toBe("B");
    expect(first?.x1).toBeCloseTo(xOf(0) + GRAPH_NODE_RADIUS);
    expect(first?.x2).toBeCloseTo(xOf(1) - GRAPH_NODE_RADIUS);
    expect(first?.y1).toBe(yOf(0));
    expect(first?.y2).toBe(yOf(0));
  });

  it("places a diamond so D sits after both B and C", () => {
    const parsed = parseDirectedGraph(DEFAULT_DIRECTED_GRAPH);
    const layout = layoutDirectedGraph(parsed.nodes, parsed.edges);
    expect(layout.nodes.map((node) => [node.node, node.rank, node.row])).toEqual([
      ["A", 0, 0],
      ["B", 1, 0],
      ["C", 1, 1],
      ["D", 2, 0],
      ["E", 3, 0],
    ]);
    expect(layout.nodes[1]?.y).toBe(yOf(0));
    expect(layout.nodes[2]?.y).toBe(yOf(1));
    expect(layout.width).toBe(box(3, GRAPH_COLUMN_GAP));
    expect(layout.height).toBe(box(1, GRAPH_ROW_GAP));
  });

  it("places leftover cycle nodes after the ranked prefix", () => {
    const layout = layoutDirectedGraph(
      ["A", "B", "C", "D"],
      [edge("A", "B"), edge("B", "C"), edge("C", "B")],
    );
    expect(layout.nodes.map((node) => [node.node, node.rank, node.row])).toEqual([
      ["A", 0, 0],
      ["B", 1, 0],
      ["C", 1, 1],
      ["D", 0, 1],
    ]);
  });

  it("places a full cycle on a circle and offsets reverse edges", () => {
    const cycle = layoutDirectedGraph(["A", "B", "C"], [edge("A", "B"), edge("B", "C"), edge("C", "A")]);
    expect(cycle.nodes.every((node) => node.rank === 0)).toBe(true);
    expect(cycle.nodes.map((node) => node.row)).toEqual([0, 1, 2]);
    expect(new Set(cycle.nodes.map((node) => node.x)).size).toBeGreaterThan(1);
    expect(cycle.nodes[0]?.y).toBeLessThan(cycle.nodes[1]?.y ?? 0);
    const back = cycle.edges.find((item) => item.from === "C" && item.to === "A");
    const throughB = cycle.nodes[1];
    expect(back).toBeDefined();
    expect(throughB).toBeDefined();
    expect(Math.abs((back?.x1 ?? 0) - (throughB?.x ?? 0)) > GRAPH_NODE_RADIUS).toBe(true);

    const pair = layoutDirectedGraph(["A", "B"], [edge("A", "B"), edge("B", "A")]);
    const forward = pair.edges[0];
    const reverse = pair.edges[1];
    expect(forward?.x1).not.toBe(reverse?.x1);
    expect(Math.abs((forward?.x1 ?? 0) - xOf(0))).toBeCloseTo(GRAPH_REVERSE_OFFSET);
    expect(Math.abs((reverse?.x1 ?? 0) - xOf(0))).toBeCloseTo(GRAPH_REVERSE_OFFSET);
  });

  it("rejects labels and edges the sort would also reject", () => {
    expect(() => layoutDirectedGraph(["A", "A"], [])).toThrow(/unique/);
    expect(() => layoutDirectedGraph(["A", ""], [])).toThrow(/non-empty/);
    expect(() => layoutDirectedGraph(["A"], [edge("A", "B")])).toThrow(/known node/);
    expect(() => layoutDirectedGraph(["A"], [edge("A", "A")])).toThrow(/self-loops/);
    expect(() => layoutDirectedGraph(["A", "B"], [edge("A", "B"), edge("A", "B")])).toThrow(/unique/);
  });
});

describe("topologicalSortFrame", () => {
  const parsed = parseDirectedGraph(DEFAULT_DIRECTED_GRAPH);
  const steps = topologicalSortSteps(parsed.nodes, parsed.edges);

  function stepWhere(predicate: (step: TopologicalSortStep) => boolean): TopologicalSortStep {
    const found = steps.find(predicate);
    if (found === undefined) throw new Error("missing step");
    return found;
  }

  it("shows in-degrees, the ready queue, and the growing order", () => {
    const start = topologicalSortFrame(stepWhere((step) => step.action === "degrees"));
    expect(start.empty).toBe(false);
    expect(start.cycle).toBe(false);
    expect(start.queue).toEqual([]);
    expect(start.order).toEqual([]);
    expect(start.nodes.map((node) => [node.node, node.inDegree, node.mark])).toEqual([
      ["A", 0, null],
      ["B", 1, null],
      ["C", 1, null],
      ["D", 2, null],
      ["E", 1, null],
    ]);

    const ready = topologicalSortFrame(stepWhere((step) => step.action === "ready"));
    expect(ready.queue).toEqual(["A"]);
    expect(ready.nodes.map((node) => [node.node, node.mark])).toEqual([
      ["A", "ready"],
      ["B", null],
      ["C", null],
      ["D", null],
      ["E", null],
    ]);

    const dequeued = topologicalSortFrame(stepWhere((step) => step.action === "dequeue" && step.node === "A"));
    expect(dequeued.order).toEqual(["A"]);
    expect(dequeued.nodes.find((node) => node.node === "A")?.mark).toBe("current");

    const decrement = topologicalSortFrame(
      stepWhere((step) => step.action === "decrement" && step.node === "B"),
    );
    expect(decrement.nodes.find((node) => node.node === "A")?.mark).toBe("source");
    expect(decrement.nodes.find((node) => node.node === "B")).toMatchObject({
      inDegree: 0,
      mark: "current",
    });
    expect(decrement.edges.find((item) => item.from === "A" && item.to === "B")?.marked).toBe(true);
    expect(decrement.edges.filter((item) => item.marked)).toHaveLength(1);

    const enqueue = topologicalSortFrame(stepWhere((step) => step.action === "enqueue" && step.node === "B"));
    expect(enqueue.queue).toEqual(["B"]);
    expect(enqueue.nodes.find((node) => node.node === "B")?.mark).toBe("current");
    expect(enqueue.edges.find((item) => item.from === "A" && item.to === "B")?.marked).toBe(true);

    const done = topologicalSortFrame(stepWhere((step) => step.action === "done"));
    expect(done.order).toEqual(["A", "B", "C", "D", "E"]);
    expect(done.queue).toEqual([]);
    expect(done.nodes.every((node) => node.mark === "ordered")).toBe(true);
    expect(done.cycle).toBe(false);
  });

  it("marks remaining nodes on a cycle and keeps the order so far", () => {
    const cycle = parseDirectedGraph(EXAMPLE_CYCLE_GRAPH);
    const cycleSteps = topologicalSortSteps(cycle.nodes, cycle.edges);
    const ending = cycleSteps.at(-1);
    if (ending === undefined) throw new Error("missing cycle");
    const frame = topologicalSortFrame(ending);
    expect(frame.cycle).toBe(true);
    expect(frame.order).toEqual([]);
    expect(frame.remaining).toEqual(["A", "B", "C"]);
    expect(frame.nodes.map((node) => [node.node, node.inDegree, node.mark])).toEqual([
      ["A", 1, "cycle"],
      ["B", 1, "cycle"],
      ["C", 1, "cycle"],
    ]);
    expect(topologicalSortGraphLabel(frame)).toBe("Directed graph, cycle");

    const mixed = topologicalSortSteps(
      ["A", "B", "C", "D"],
      [edge("A", "B"), edge("B", "C"), edge("C", "B")],
    ).at(-1);
    if (mixed === undefined) throw new Error("missing mixed cycle");
    const mixedFrame = topologicalSortFrame(mixed);
    expect(mixedFrame.order).toEqual(["A", "D"]);
    expect(mixedFrame.nodes.map((node) => [node.node, node.mark])).toEqual([
      ["A", "ordered"],
      ["B", "cycle"],
      ["C", "cycle"],
      ["D", "ordered"],
    ]);
  });

  it("shows an empty graph on the finished empty trace", () => {
    const empty = topologicalSortSteps([], []).at(-1);
    if (empty === undefined) throw new Error("missing empty");
    expect(topologicalSortFrame(empty)).toMatchObject({
      empty: true,
      cycle: false,
      nodes: [],
      edges: [],
      order: [],
    });
    expect(topologicalSortGraphLabel({ empty: true, cycle: false })).toBe("Empty graph");
  });

  it("rejects a step that points at the wrong node or edge", () => {
    const start = steps[0];
    if (start === undefined) throw new Error("missing start");
    const missing: TopologicalSortStep = {
      ...start,
      action: "dequeue",
      node: "Z",
      from: null,
      inDegree: null,
      order: ["Z"],
      remaining: ["A", "B", "C", "D", "E"],
      message: "Dequeue Z.",
    };
    expect(() => topologicalSortFrame(missing)).toThrow(/missing node/);

    const stray: TopologicalSortStep = {
      ...start,
      action: "decrement",
      node: "B",
      from: "E",
      inDegree: 0,
      message: "Decrement B.",
    };
    expect(() => topologicalSortFrame(stray)).toThrow(/outgoing edge/);
  });
});

describe("topological sort labels", () => {
  it("names the caption, the graph, and the highlighted node for each action", () => {
    expect(
      topologicalSortResultLabel({
        action: "degrees",
        node: null,
        from: null,
        inDegree: null,
        order: [],
        remaining: ["A"],
        queue: [],
      }),
    ).toBe("in-degrees counted");
    expect(
      topologicalSortResultLabel({
        action: "ready",
        node: null,
        from: null,
        inDegree: null,
        order: [],
        remaining: ["A"],
        queue: ["A"],
      }),
    ).toBe("ready queue filled");
    expect(
      topologicalSortResultLabel({
        action: "ready",
        node: null,
        from: null,
        inDegree: null,
        order: [],
        remaining: ["A"],
        queue: [],
      }),
    ).toBe("no node with in-degree 0");
    expect(
      topologicalSortResultLabel({
        action: "dequeue",
        node: "A",
        from: null,
        inDegree: null,
        order: ["A"],
        remaining: [],
        queue: [],
      }),
    ).toBe("dequeued A");
    expect(
      topologicalSortResultLabel({
        action: "decrement",
        node: "B",
        from: "A",
        inDegree: 0,
        order: ["A"],
        remaining: ["B"],
        queue: [],
      }),
    ).toBe("decremented B to 0");
    expect(
      topologicalSortResultLabel({
        action: "enqueue",
        node: "B",
        from: "A",
        inDegree: 0,
        order: ["A"],
        remaining: ["B"],
        queue: ["B"],
      }),
    ).toBe("enqueued B");
    expect(
      topologicalSortResultLabel({
        action: "done",
        node: null,
        from: null,
        inDegree: null,
        order: ["A", "B"],
        remaining: [],
        queue: [],
      }),
    ).toBe("order A, B");
    expect(
      topologicalSortResultLabel({
        action: "done",
        node: null,
        from: null,
        inDegree: null,
        order: [],
        remaining: [],
        queue: [],
      }),
    ).toBe("empty order");
    expect(
      topologicalSortResultLabel({
        action: "cycle",
        node: null,
        from: null,
        inDegree: null,
        order: ["A"],
        remaining: ["B", "C"],
        queue: [],
      }),
    ).toBe("cycle: B, C");

    expect(topologicalSortNodeLabel("A", 0, null)).toBe("A, in-degree 0");
    expect(topologicalSortNodeLabel("A", 0, "ready")).toBe("A, in-degree 0, ready");
    expect(topologicalSortNodeLabel("A", 0, "ordered")).toBe("A, in-degree 0, in the order");
    expect(topologicalSortNodeLabel("B", 0, "current")).toBe("B, in-degree 0, current");
    expect(topologicalSortNodeLabel("A", 0, "source")).toBe("A, in-degree 0, just dequeued");
    expect(topologicalSortNodeLabel("C", 1, "cycle")).toBe("C, in-degree 1, still in the cycle");
    expect(topologicalSortGraphLabel({ empty: false, cycle: false })).toBe("Directed graph");
    expect(topologicalSortGraphLabel({ empty: true, cycle: true })).toBe("Empty graph, cycle");
  });
});

describe("default topological sort trace", () => {
  it("uses the same default graph as the view and plays every action", () => {
    expect(VIEW_DEFAULT).toBe(DEFAULT_DIRECTED_GRAPH);
    const parsed = parseDirectedGraph(DEFAULT_DIRECTED_GRAPH);
    const steps = topologicalSortSteps(parsed.nodes, parsed.edges);
    expect(steps[0]?.action).toBe("degrees");
    expect(steps.some((step) => step.action === "ready")).toBe(true);
    expect(steps.some((step) => step.action === "dequeue")).toBe(true);
    expect(steps.some((step) => step.action === "decrement")).toBe(true);
    expect(steps.some((step) => step.action === "enqueue")).toBe(true);
    expect(steps.at(-1)?.action).toBe("done");
    for (const step of steps) {
      expect(() => topologicalSortFrame(step)).not.toThrow();
    }
  });
});
