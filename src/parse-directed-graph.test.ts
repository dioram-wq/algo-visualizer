import { describe, expect, it } from "vitest";
import { topologicalSortSteps } from "./algorithms/topological-sort.ts";
import {
  DEFAULT_DIRECTED_GRAPH,
  EXAMPLE_CYCLE_GRAPH,
  parseDirectedGraph,
} from "./parse-directed-graph.ts";

describe("parseDirectedGraph", () => {
  it("reads nodes, edges, and the default graphs", () => {
    expect(parseDirectedGraph("A, B, C\nA -> B, B -> C")).toEqual({
      nodes: ["A", "B", "C"],
      edges: [
        ["A", "B"],
        ["B", "C"],
      ],
    });
    expect(parseDirectedGraph("C A B\nA->B\nC -> B")).toEqual({
      nodes: ["C", "A", "B"],
      edges: [
        ["A", "B"],
        ["C", "B"],
      ],
    });
    expect(parseDirectedGraph("A, B")).toEqual({ nodes: ["A", "B"], edges: [] });
    expect(parseDirectedGraph(DEFAULT_DIRECTED_GRAPH)).toEqual({
      nodes: ["A", "B", "C", "D", "E"],
      edges: [
        ["A", "B"],
        ["A", "C"],
        ["B", "D"],
        ["C", "D"],
        ["D", "E"],
      ],
    });
    expect(parseDirectedGraph(EXAMPLE_CYCLE_GRAPH).edges).toEqual([
      ["A", "B"],
      ["B", "C"],
      ["C", "A"],
    ]);
  });

  it("rejects a picture that is not one directed graph", () => {
    expect(() => parseDirectedGraph("")).toThrow(/Enter a directed graph/);
    expect(() => parseDirectedGraph("   \n")).toThrow(/Enter a directed graph/);
    expect(() => parseDirectedGraph("A, A")).toThrow(/listed more than once/);
    expect(() => parseDirectedGraph("A, B-C")).toThrow(/not a node label/);
    expect(() => parseDirectedGraph("A, B\n\nA -> B")).toThrow(/blank edge row/);
    expect(() => parseDirectedGraph("A, B\nA B")).toThrow(/not a directed edge/);
    expect(() => parseDirectedGraph("A, B\nA -> C")).toThrow(/not in the node list/);
    expect(() => parseDirectedGraph("A\nA -> A")).toThrow(/self-loop/);
    expect(() => parseDirectedGraph("A, B\nA -> B, A -> B")).toThrow(/repeats a directed edge/);
  });

  it("leaves the parsed graph unchanged when the sort runs", () => {
    const parsed = parseDirectedGraph(DEFAULT_DIRECTED_GRAPH);
    const nodes = parsed.nodes.slice();
    const edges = parsed.edges.map((edge) => [edge[0], edge[1]]);
    const steps = topologicalSortSteps(parsed.nodes, parsed.edges);
    expect(parsed.nodes).toEqual(nodes);
    expect(parsed.edges).toEqual(edges);
    expect(steps.at(-1)?.action).toBe("done");
    expect(steps.at(-1)?.order).toEqual(["A", "B", "C", "D", "E"]);

    const cycle = parseDirectedGraph(EXAMPLE_CYCLE_GRAPH);
    const cycleSteps = topologicalSortSteps(cycle.nodes, cycle.edges);
    expect(cycleSteps.at(-1)?.action).toBe("cycle");
    expect(cycleSteps.at(-1)?.remaining).toEqual(["A", "B", "C"]);
  });
});
