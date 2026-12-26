import type { TopologicalSortEdge, TopologicalSortStep } from "./algorithms/topological-sort.ts";

/** Horizontal distance between neighboring ranks, in pixels. */
export const GRAPH_COLUMN_GAP = 108;
/** Vertical distance between neighboring nodes in one rank, in pixels. */
export const GRAPH_ROW_GAP = 84;
/** Radius of a drawn node, in pixels. Edges meet the rim. */
export const GRAPH_NODE_RADIUS = 26;
/** Space around the outermost nodes, in pixels. */
export const GRAPH_PADDING = 24;
/** Sideways shift when both directions of a pair of nodes are drawn. */
export const GRAPH_REVERSE_OFFSET = 10;
/** Gap between neighboring nodes on a cycle circle, in pixels. */
export const GRAPH_CYCLE_GAP = 36;

export interface GraphPoint {
  readonly node: string;
  readonly x: number;
  readonly y: number;
  readonly rank: number;
  readonly row: number;
}

export interface GraphEdge {
  readonly from: string;
  readonly to: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface GraphLayout {
  readonly nodes: readonly GraphPoint[];
  readonly edges: readonly GraphEdge[];
  readonly width: number;
  readonly height: number;
}

export type TopologicalSortMark = "ready" | "ordered" | "current" | "source" | "cycle";

export interface TopologicalSortFrameNode extends GraphPoint {
  readonly inDegree: number;
  readonly mark: TopologicalSortMark | null;
}

export interface TopologicalSortFrameEdge extends GraphEdge {
  readonly marked: boolean;
}

export interface TopologicalSortFrame {
  readonly nodes: readonly TopologicalSortFrameNode[];
  readonly edges: readonly TopologicalSortFrameEdge[];
  readonly queue: readonly string[];
  readonly order: readonly string[];
  readonly remaining: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly empty: boolean;
  readonly cycle: boolean;
}

/**
 * Place a small directed graph in ranks.
 * A node with in-degree 0 sits in rank 0. Every other ranked node sits one
 * rank after its latest predecessor. Nodes that never receive a rank,
 * because they sit on a cycle, share the rank after the last ranked node.
 * One or two leftover nodes stack in that rank. Three or more leftover
 * nodes sit on a circle, so a back edge does not hide behind the others.
 * Within a rank, nodes keep the order they were given. An empty graph has
 * no nodes. The inputs are not mutated.
 */
export function layoutDirectedGraph(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
): GraphLayout {
  assertGraph(nodes, edges);
  if (nodes.length === 0) {
    return { nodes: [], edges: [], width: 0, height: 0 };
  }

  const ranked = rankNodes(nodes, edges);
  const leftover = nodes.filter((node) => !ranked.has(node));
  const leftoverRank = leftoverRankOf(ranked);
  const rows = new Map<number, number>();
  const placed: GraphPoint[] = [];
  let maxRank = 0;
  let maxRow = 0;

  for (const node of nodes) {
    const rank = ranked.get(node);
    if (rank === undefined) continue;
    const row = rows.get(rank) ?? 0;
    rows.set(rank, row + 1);
    if (rank > maxRank) maxRank = rank;
    if (row > maxRow) maxRow = row;
    placed.push({
      node,
      x: atX(rank),
      y: atY(row),
      rank,
      row,
    });
  }

  let width = ranked.size === 0 ? 0 : span(maxRank, GRAPH_COLUMN_GAP);
  let height = ranked.size === 0 ? 0 : span(maxRow, GRAPH_ROW_GAP);

  if (leftover.length > 0 && leftover.length < 3) {
    leftover.forEach((node, row) => {
      if (row > maxRow) maxRow = row;
      placed.push({
        node,
        x: atX(leftoverRank),
        y: atY(row),
        rank: leftoverRank,
        row,
      });
    });
    width = Math.max(width, span(leftoverRank, GRAPH_COLUMN_GAP));
    height = Math.max(height, span(Math.max(maxRow, leftover.length - 1), GRAPH_ROW_GAP));
  } else if (leftover.length >= 3) {
    const circle = placeCycle(leftover, leftoverRank, ranked.size === 0 ? 0 : width);
    placed.push(...circle.nodes);
    width = Math.max(width, circle.width);
    height = Math.max(height, circle.height);
  }

  const order = new Map(nodes.map((node, index) => [node, index]));
  placed.sort((left, right) => (order.get(left.node) ?? 0) - (order.get(right.node) ?? 0));

  const points = new Map(placed.map((point) => [point.node, point]));
  const drawn = new Set(edges.map((edge) => edgeKey(edge[0], edge[1])));
  const links = edges.map((edge) => link(edge, points, drawn));

  return {
    nodes: placed,
    edges: links,
    width,
    height,
  };
}

/** Map one generator step onto layout positions, in-degrees, and highlights. */
export function topologicalSortFrame(step: TopologicalSortStep): TopologicalSortFrame {
  const layout = layoutDirectedGraph(step.nodes, step.edges);
  const degrees = degreeMap(step);
  const highlight = highlightFor(step);

  return {
    nodes: layout.nodes.map((node) => {
      const inDegree = degrees.get(node.node);
      if (inDegree === undefined) {
        throw new RangeError("A topological sort step is missing a node's in-degree.");
      }
      return {
        ...node,
        inDegree,
        mark: highlight.marks.get(node.node) ?? null,
      };
    }),
    edges: layout.edges.map((edge) => ({
      ...edge,
      marked: highlight.edge !== null && edge.from === highlight.edge[0] && edge.to === highlight.edge[1],
    })),
    queue: step.queue,
    order: step.order,
    remaining: step.remaining,
    width: layout.width,
    height: layout.height,
    empty: layout.nodes.length === 0,
    cycle: step.action === "cycle",
  };
}

/** Short caption under the graph for the current step. */
export function topologicalSortResultLabel(
  step: Pick<
    TopologicalSortStep,
    "action" | "node" | "from" | "inDegree" | "order" | "remaining" | "queue"
  >,
): string {
  switch (step.action) {
    case "degrees":
      return "in-degrees counted";
    case "ready":
      return step.queue.length === 0 ? "no node with in-degree 0" : "ready queue filled";
    case "dequeue":
      return step.node === null ? "" : `dequeued ${step.node}`;
    case "decrement":
      if (step.node === null || step.inDegree === null) return "";
      return `decremented ${step.node} to ${String(step.inDegree)}`;
    case "enqueue":
      return step.node === null ? "" : `enqueued ${step.node}`;
    case "done":
      return step.order.length === 0 ? "empty order" : `order ${step.order.join(", ")}`;
    case "cycle":
      return step.remaining.length === 0
        ? "cycle"
        : `cycle: ${step.remaining.join(", ")}`;
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected topological sort action: ${String(unexpected)}`);
    }
  }
}

/** Accessible name for one drawn node, including its in-degree and highlight. */
export function topologicalSortNodeLabel(
  node: string,
  inDegree: number,
  mark: TopologicalSortMark | null,
): string {
  const text = `${node}, in-degree ${String(inDegree)}`;
  switch (mark) {
    case null:
      return text;
    case "ready":
      return `${text}, ready`;
    case "ordered":
      return `${text}, in the order`;
    case "current":
      return `${text}, current`;
    case "source":
      return `${text}, just dequeued`;
    case "cycle":
      return `${text}, still in the cycle`;
    default: {
      const unexpected: never = mark;
      throw new Error(`Unexpected topological sort mark: ${String(unexpected)}`);
    }
  }
}

/** Accessible name for the drawn graph. */
export function topologicalSortGraphLabel(frame: Pick<TopologicalSortFrame, "empty" | "cycle">): string {
  if (frame.empty && frame.cycle) return "Empty graph, cycle";
  if (frame.empty) return "Empty graph";
  if (frame.cycle) return "Directed graph, cycle";
  return "Directed graph";
}

function atX(rank: number): number {
  return GRAPH_PADDING + GRAPH_NODE_RADIUS + rank * GRAPH_COLUMN_GAP;
}

function atY(row: number): number {
  return GRAPH_PADDING + GRAPH_NODE_RADIUS + row * GRAPH_ROW_GAP;
}

function span(gaps: number, gap: number): number {
  return GRAPH_PADDING * 2 + GRAPH_NODE_RADIUS * 2 + gaps * gap;
}

function assertGraph(nodes: readonly string[], edges: readonly TopologicalSortEdge[]): void {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    throw new RangeError("A graph layout expects nodes and directed edges.");
  }
  const seen = new Set<string>();
  for (const node of nodes) {
    if (typeof node !== "string" || node.length === 0) {
      throw new RangeError("A graph layout expects every node label to be a non-empty string.");
    }
    if (seen.has(node)) {
      throw new RangeError("A graph layout expects unique node labels.");
    }
    seen.add(node);
  }
  const known = new Set(nodes);
  const links = new Set<string>();
  for (const edge of edges) {
    if (!Array.isArray(edge) || edge.length !== 2) {
      throw new RangeError("A graph layout expects every edge to name two nodes.");
    }
    const from = edge[0];
    const to = edge[1];
    if (typeof from !== "string" || typeof to !== "string" || from.length === 0 || to.length === 0) {
      throw new RangeError("A graph layout expects every edge to name two nodes.");
    }
    if (!known.has(from) || !known.has(to)) {
      throw new RangeError("A graph layout expects every edge endpoint to be a known node.");
    }
    if (from === to) {
      throw new RangeError("A graph layout expects no self-loops.");
    }
    const id = edgeKey(from, to);
    if (links.has(id)) {
      throw new RangeError("A graph layout expects unique directed edges.");
    }
    links.add(id);
  }
}

function leftoverRankOf(ranked: ReadonlyMap<string, number>): number {
  let leftoverRank = 0;
  for (const rank of ranked.values()) {
    if (rank + 1 > leftoverRank) leftoverRank = rank + 1;
  }
  return leftoverRank;
}

function placeCycle(
  nodes: readonly string[],
  rank: number,
  offsetX: number,
): { nodes: GraphPoint[]; width: number; height: number } {
  const radius = cycleRadius(nodes.length);
  const centerX = offsetX + GRAPH_PADDING + GRAPH_NODE_RADIUS + radius;
  const centerY = GRAPH_PADDING + GRAPH_NODE_RADIUS + radius;
  const placed = nodes.map((node, row) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * row) / nodes.length;
    return {
      node,
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
      rank,
      row,
    };
  });
  const size = GRAPH_PADDING * 2 + (GRAPH_NODE_RADIUS + radius) * 2;
  return {
    nodes: placed,
    width: offsetX + size,
    height: size,
  };
}

function cycleRadius(count: number): number {
  const chord = GRAPH_NODE_RADIUS * 2 + GRAPH_CYCLE_GAP;
  return Math.max(GRAPH_ROW_GAP, chord / (2 * Math.sin(Math.PI / count)));
}

function rankNodes(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
): Map<string, number> {
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const node of nodes) {
    indegree.set(node, 0);
    outgoing.set(node, []);
  }
  for (const edge of edges) {
    const next = outgoing.get(edge[0]);
    const count = indegree.get(edge[1]);
    if (next === undefined || count === undefined) {
      throw new RangeError("A graph layout lost an edge.");
    }
    next.push(edge[1]);
    indegree.set(edge[1], count + 1);
  }

  const ranks = new Map<string, number>();
  const tentative = new Map<string, number>();
  const queue: string[] = [];
  for (const node of nodes) {
    if ((indegree.get(node) ?? 0) === 0) {
      ranks.set(node, 0);
      queue.push(node);
    }
  }

  while (queue.length > 0) {
    const node = queue.shift();
    if (node === undefined) throw new RangeError("A graph layout lost a ready node.");
    const rank = ranks.get(node);
    if (rank === undefined) throw new RangeError("A graph layout lost a rank.");
    for (const neighbor of outgoing.get(node) ?? []) {
      const previous = tentative.get(neighbor) ?? -1;
      if (rank + 1 > previous) tentative.set(neighbor, rank + 1);
      const left = (indegree.get(neighbor) ?? 0) - 1;
      indegree.set(neighbor, left);
      if (left === 0) {
        ranks.set(neighbor, tentative.get(neighbor) ?? rank + 1);
        queue.push(neighbor);
      }
    }
  }

  return ranks;
}

function link(
  edge: TopologicalSortEdge,
  points: ReadonlyMap<string, GraphPoint>,
  drawn: ReadonlySet<string>,
): GraphEdge {
  const from = points.get(edge[0]);
  const to = points.get(edge[1]);
  if (from === undefined || to === undefined) {
    throw new RangeError("A graph layout lost a node.");
  }
  const reverse = drawn.has(edgeKey(edge[1], edge[0]));
  const ends = shorten(from.x, from.y, to.x, to.y, reverse);
  return {
    from: edge[0],
    to: edge[1],
    x1: ends.x1,
    y1: ends.y1,
    x2: ends.x2,
    y2: ends.y2,
  };
}

function shorten(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  reverse: boolean,
): { x1: number; y1: number; x2: number; y2: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    throw new RangeError("A graph layout placed two nodes on the same point.");
  }
  const ux = dx / length;
  const uy = dy / length;
  const px = reverse ? -uy * GRAPH_REVERSE_OFFSET : 0;
  const py = reverse ? ux * GRAPH_REVERSE_OFFSET : 0;
  return {
    x1: x1 + ux * GRAPH_NODE_RADIUS + px,
    y1: y1 + uy * GRAPH_NODE_RADIUS + py,
    x2: x2 - ux * GRAPH_NODE_RADIUS + px,
    y2: y2 - uy * GRAPH_NODE_RADIUS + py,
  };
}

function degreeMap(step: TopologicalSortStep): Map<string, number> {
  if (step.degrees.length !== step.nodes.length) {
    throw new RangeError("A topological sort step is missing a node's in-degree.");
  }
  const degrees = new Map<string, number>();
  for (let index = 0; index < step.nodes.length; index += 1) {
    const node = step.nodes[index];
    const entry = step.degrees[index];
    if (node === undefined || entry === undefined || entry.node !== node) {
      throw new RangeError("A topological sort step does not keep in-degrees in node order.");
    }
    degrees.set(node, entry.inDegree);
  }
  return degrees;
}

interface Highlight {
  readonly marks: ReadonlyMap<string, TopologicalSortMark>;
  readonly edge: TopologicalSortEdge | null;
}

function highlightFor(step: TopologicalSortStep): Highlight {
  const marks = new Map<string, TopologicalSortMark>();
  const ordered = new Set(step.order);
  const queued = new Set(step.queue);

  for (const node of step.order) marks.set(node, "ordered");
  for (const node of step.queue) {
    if (!ordered.has(node)) marks.set(node, "ready");
  }
  if (step.action === "cycle") {
    for (const node of step.remaining) marks.set(node, "cycle");
  }

  if (step.action === "dequeue" || step.action === "decrement" || step.action === "enqueue") {
    const current = requireNode(step.node);
    if (!step.nodes.includes(current)) {
      throw new RangeError("A topological sort step points at a missing node.");
    }
    marks.set(current, "current");
  }

  if (step.action === "decrement" || step.action === "enqueue") {
    const source = requireFrom(step.from);
    if (!step.nodes.includes(source)) {
      throw new RangeError("A topological sort step points at a missing source node.");
    }
    if (source !== step.node) marks.set(source, "source");
    const neighbor = requireNode(step.node);
    if (!hasEdge(step.edges, source, neighbor)) {
      throw new RangeError("A topological sort step is not along an outgoing edge.");
    }
    return { marks, edge: [source, neighbor] };
  }

  if (step.action === "degrees" || step.action === "ready" || step.action === "done" || step.action === "cycle") {
    if (step.node !== null || step.from !== null) {
      throw new RangeError("This topological sort step names a node.");
    }
    return { marks, edge: null };
  }

  if (step.action === "dequeue") {
    if (step.from !== null) throw new RangeError("A dequeue step names a source node.");
    const current = requireNode(step.node);
    if (!ordered.has(current) || queued.has(current)) {
      throw new RangeError("A dequeue step does not append its node to the order.");
    }
    return { marks, edge: null };
  }

  const unexpected: never = step.action;
  throw new Error(`Unexpected topological sort action: ${String(unexpected)}`);
}

function requireNode(node: string | null): string {
  if (node === null) throw new RangeError("A topological sort step is missing its node.");
  return node;
}

function requireFrom(from: string | null): string {
  if (from === null) throw new RangeError("A topological sort step is missing its source node.");
  return from;
}

function hasEdge(edges: readonly TopologicalSortEdge[], from: string, to: string): boolean {
  return edges.some((edge) => edge[0] === from && edge[1] === to);
}

function edgeKey(from: string, to: string): string {
  return `${from}\0${to}`;
}
