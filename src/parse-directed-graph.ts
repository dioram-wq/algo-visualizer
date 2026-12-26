import type { TopologicalSortEdge } from "./algorithms/topological-sort.ts";

export interface ParsedDirectedGraph {
  readonly nodes: readonly string[];
  readonly edges: readonly TopologicalSortEdge[];
}

/**
 * A small DAG for Kahn's algorithm.
 * A is the only source. D waits on both B and C, and E waits on D.
 */
export const DEFAULT_DIRECTED_GRAPH = [
  "A, B, C, D, E",
  "A -> B, A -> C, B -> D, C -> D, D -> E",
].join("\n");

/**
 * A cycle with no source.
 * Kahn's algorithm reports that A, B, and C remain.
 */
export const EXAMPLE_CYCLE_GRAPH = ["A, B, C", "A -> B, B -> C, C -> A"].join("\n");

/**
 * Parse a small directed graph.
 * The first line lists unique node labels, separated by commas or spaces.
 * Later lines list directed edges as `from -> to`, separated by commas or
 * newlines. A graph with nodes and no edges is allowed. Labels keep the
 * case they were given. Every edge must name two known nodes, must not be
 * a self-loop, and must not repeat an earlier edge.
 */
export function parseDirectedGraph(text: string): ParsedDirectedGraph {
  const trimmed = text.trim();
  if (trimmed === "") {
    throw new Error(
      'Enter a directed graph. The first line lists the nodes, and later lines list edges such as "A -> B".',
    );
  }

  const lines = trimmed.split(/\r?\n/).map((line) => line.trim());
  const nodeLine = lines[0];
  if (nodeLine === undefined || nodeLine === "") {
    throw new Error("The graph is missing its node list.");
  }

  const nodes = parseNodes(nodeLine);
  const edges: TopologicalSortEdge[] = [];
  const known = new Set(nodes);
  const seen = new Set<string>();

  for (let index = 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line === undefined || line === "") {
      throw new Error("The graph has a blank edge row.");
    }
    const tokens = splitEdges(line);
    if (tokens.length === 0) {
      throw new Error("The graph has a blank edge row.");
    }
    for (const token of tokens) {
      const edge = parseEdge(token, known);
      const id = edgeKey(edge[0], edge[1]);
      if (seen.has(id)) {
        throw new Error(`"${token}" repeats a directed edge.`);
      }
      seen.add(id);
      edges.push(edge);
    }
  }

  return { nodes, edges };
}

function parseNodes(line: string): string[] {
  const labels = splitList(line);
  if (labels.length === 0) {
    throw new Error("The graph is missing its node list.");
  }
  const seen = new Set<string>();
  for (const label of labels) {
    if (!isNodeLabel(label)) {
      throw new Error(`"${label}" is not a node label.`);
    }
    if (seen.has(label)) {
      throw new Error(`"${label}" is listed more than once.`);
    }
    seen.add(label);
  }
  return labels;
}

function parseEdge(token: string, known: ReadonlySet<string>): TopologicalSortEdge {
  const parts = token.split(/\s*->\s*/);
  if (parts.length !== 2) {
    throw new Error(`"${token}" is not a directed edge. Use "A -> B".`);
  }
  const from = parts[0]?.trim() ?? "";
  const to = parts[1]?.trim() ?? "";
  if (from === "" || to === "") {
    throw new Error(`"${token}" is not a directed edge. Use "A -> B".`);
  }
  if (!isNodeLabel(from) || !isNodeLabel(to)) {
    throw new Error(`"${token}" is not a directed edge. Use "A -> B".`);
  }
  if (!known.has(from) || !known.has(to)) {
    throw new Error(`"${token}" names a node that is not in the node list.`);
  }
  if (from === to) {
    throw new Error(`"${token}" is a self-loop.`);
  }
  return Object.freeze([from, to]);
}

function splitList(line: string): string[] {
  return line
    .split(/[\s,]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function splitEdges(line: string): string[] {
  return line
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function isNodeLabel(label: string): boolean {
  return /^[A-Za-z0-9_]+$/.test(label);
}

function edgeKey(from: string, to: string): string {
  return `${from}\0${to}`;
}
