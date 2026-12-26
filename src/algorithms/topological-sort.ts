import { codeLine, type CodeListing, type CodeStep } from "../code-panel.ts";

export type TopologicalSortAction =
  | "degrees"
  | "ready"
  | "dequeue"
  | "decrement"
  | "enqueue"
  | "done"
  | "cycle";

/** A directed edge from the first node to the second. */
export type TopologicalSortEdge = readonly [from: string, to: string];

/**
 * Short Kahn pseudocode for a directed graph.
 * The sort counts each node's in-degree, then enqueues every node whose
 * in-degree is 0, in the order the nodes were given. While the queue is not
 * empty it dequeues the front, appends that node to the order, and decrements
 * each outgoing neighbor. A neighbor whose in-degree reaches 0 is enqueued.
 * When the queue empties, every node in the order is a topological order.
 * Nodes left out still have in-degree above 0, so those remaining nodes form
 * a cycle. Counting in-degrees, filling the ready queue, dequeuing, decrementing,
 * enqueueing a neighbor, finishing, and reporting a cycle are different lines.
 * The procedure headers sit between those lines.
 */
export const TOPOLOGICAL_SORT_CODE: CodeListing = {
  lines: Object.freeze([
    "Kahn(nodes, edges)",
    "    count the in-degree of each node",
    "    enqueue every node with in-degree 0",
    "    while the queue is not empty",
    "        dequeue a node and append it to the order",
    "        for each outgoing neighbor",
    "            decrement that neighbor's in-degree",
    "            if the in-degree is 0 then enqueue that neighbor",
    "    if every node is in the order then return the order",
    "    the remaining nodes form a cycle",
  ]),
};

const TOPOLOGICAL_SORT_LINE = {
  degrees: 1,
  ready: 2,
  dequeue: 4,
  decrement: 6,
  enqueue: 7,
  done: 8,
  cycle: 9,
} as const satisfies Record<TopologicalSortAction, number>;

/** One node and its remaining in-degree. */
export interface TopologicalSortDegree {
  readonly node: string;
  readonly inDegree: number;
}

export interface TopologicalSortStep extends CodeStep {
  /** Node labels as given. The same frozen list on every step. */
  readonly nodes: readonly string[];
  /** Directed edges as given. The same frozen list on every step. */
  readonly edges: readonly TopologicalSortEdge[];
  readonly action: TopologicalSortAction;
  /**
   * Node dequeued, decremented, or enqueued. Null on the in-degree count,
   * the opening ready queue, a finished order, and a cycle.
   */
  readonly node: string | null;
  /**
   * Node just dequeued, on a decrement or a later enqueue. Null on every
   * other step.
   */
  readonly from: string | null;
  /**
   * In-degree of `node` after a decrement or a later enqueue. Null on every
   * other step.
   */
  readonly inDegree: number | null;
  /** Remaining in-degree of every node, in the order the nodes were given. */
  readonly degrees: readonly TopologicalSortDegree[];
  /** Ready queue after this step. Index 0 is the front. */
  readonly queue: readonly string[];
  /** Topological order so far. */
  readonly order: readonly string[];
  /**
   * Nodes not yet in the order, in the order they were given. On a cycle
   * step these are the remaining nodes whose in-degree stayed above 0.
   * Empty on a finished order.
   */
  readonly remaining: readonly string[];
  /** 0-based index into `TOPOLOGICAL_SORT_CODE.lines`. */
  readonly line: number;
  readonly message: string;
}

const NO_NODES: readonly string[] = Object.freeze([]);

const NO_DEGREES: readonly TopologicalSortDegree[] = Object.freeze([]);

/**
 * Record Kahn's topological sort on a small directed graph.
 *
 * The caller's nodes and edges are copied, and each snapshot is frozen, so
 * later edits do not rewrite old steps. Every node label must be a unique
 * non-empty string. Every edge must name two known nodes, must not be a
 * self-loop, and must not repeat an earlier edge.
 *
 * In-degree is the number of incoming edges. Nodes with in-degree 0 join
 * the ready queue in the order they appear in the node list. The queue is
 * first-in, first-out. Outgoing neighbors are visited in the order those
 * edges were given. A neighbor joins the queue when its in-degree reaches
 * 0. When the queue empties, a complete order is a topological order. If
 * some nodes were never dequeued, those remaining nodes still have
 * in-degree above 0 and form a cycle. An empty graph finishes with an
 * empty order.
 */
export function topologicalSortSteps(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
): TopologicalSortStep[] {
  const labels = copyNodes(nodes);
  const links = copyEdges(edges, labels);
  const outgoing = adjacency(labels, links);
  const indegree = countDegrees(labels, links);

  const steps: TopologicalSortStep[] = [];
  const queue: string[] = [];
  const order: string[] = [];
  const queued = new Set<string>();
  const ordered = new Set<string>();

  steps.push(makeStep("degrees", null, null, null));

  for (const node of labels) {
    if (degreeOf(indegree, node) === 0) {
      queue.push(node);
      queued.add(node);
    }
  }
  steps.push(makeStep("ready", null, null, null));

  while (queue.length > 0) {
    const node = takeFront();
    steps.push(makeStep("dequeue", node, null, null));
    for (const neighbor of outgoing.get(node) ?? []) {
      const next = degreeOf(indegree, neighbor) - 1;
      if (next < 0) throw new Error("A neighbor's in-degree fell below 0.");
      indegree.set(neighbor, next);
      steps.push(makeStep("decrement", neighbor, node, next));
      if (next === 0) {
        if (queued.has(neighbor) || ordered.has(neighbor)) {
          throw new Error("A node reached in-degree 0 after it was already ready.");
        }
        queue.push(neighbor);
        queued.add(neighbor);
        steps.push(makeStep("enqueue", neighbor, node, 0));
      }
    }
  }

  if (order.length === labels.length) {
    steps.push(makeStep("done", null, null, null));
  } else {
    steps.push(makeStep("cycle", null, null, null));
  }
  return steps;

  function takeFront(): string {
    const node = queue.shift();
    if (node === undefined) throw new Error("The ready queue was empty.");
    if (ordered.has(node)) throw new Error("A node already in the order was still queued.");
    if (degreeOf(indegree, node) !== 0) throw new Error("A queued node still has incoming edges.");
    order.push(node);
    ordered.add(node);
    return node;
  }

  function makeStep(
    action: TopologicalSortAction,
    node: string | null,
    from: string | null,
    inDegree: number | null,
  ): TopologicalSortStep {
    return step(
      labels,
      links,
      action,
      node,
      from,
      inDegree,
      snapshotDegrees(labels, indegree),
      snapshotNodes(queue),
      snapshotNodes(order),
      remainingOf(labels, ordered),
    );
  }
}

function copyNodes(nodes: readonly string[]): readonly string[] {
  if (!Array.isArray(nodes)) {
    throw new RangeError("topologicalSortSteps expects a list of node labels.");
  }
  const seen = new Set<string>();
  const labels = nodes.map((node) => {
    if (typeof node !== "string" || node.length === 0) {
      throw new RangeError("topologicalSortSteps expects every node label to be a non-empty string.");
    }
    if (seen.has(node)) {
      throw new RangeError("topologicalSortSteps expects unique node labels.");
    }
    seen.add(node);
    return node;
  });
  return Object.freeze(labels);
}

function copyEdges(
  edges: readonly TopologicalSortEdge[],
  nodes: readonly string[],
): readonly TopologicalSortEdge[] {
  if (!Array.isArray(edges)) {
    throw new RangeError("topologicalSortSteps expects a list of directed edges.");
  }
  const known = new Set(nodes);
  const seen = new Set<string>();
  const links = edges.map((edge) => {
    const pair = readEdge(edge);
    if (!known.has(pair[0]) || !known.has(pair[1])) {
      throw new RangeError("topologicalSortSteps expects every edge endpoint to be a known node.");
    }
    if (pair[0] === pair[1]) {
      throw new RangeError("topologicalSortSteps expects no self-loops.");
    }
    const id = edgeKey(pair[0], pair[1]);
    if (seen.has(id)) {
      throw new RangeError("topologicalSortSteps expects unique directed edges.");
    }
    seen.add(id);
    return pair;
  });
  return Object.freeze(links);
}

function readEdge(edge: TopologicalSortEdge): TopologicalSortEdge {
  if (!Array.isArray(edge) || edge.length !== 2) {
    throw new RangeError("topologicalSortSteps expects every edge to name two nodes.");
  }
  const from = edge[0];
  const to = edge[1];
  if (typeof from !== "string" || typeof to !== "string" || from.length === 0 || to.length === 0) {
    throw new RangeError("topologicalSortSteps expects every edge to name two nodes.");
  }
  return Object.freeze([from, to]);
}

function adjacency(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
): Map<string, string[]> {
  const outgoing = new Map<string, string[]>();
  for (const node of nodes) outgoing.set(node, []);
  for (const edge of edges) {
    const list = outgoing.get(edge[0]);
    if (list === undefined) throw new Error("An edge starts at an unknown node.");
    list.push(edge[1]);
  }
  return outgoing;
}

function countDegrees(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
): Map<string, number> {
  const indegree = new Map<string, number>();
  for (const node of nodes) indegree.set(node, 0);
  for (const edge of edges) {
    const current = indegree.get(edge[1]);
    if (current === undefined) throw new Error("An edge ends at an unknown node.");
    indegree.set(edge[1], current + 1);
  }
  return indegree;
}

function degreeOf(indegree: ReadonlyMap<string, number>, node: string): number {
  const value = indegree.get(node);
  if (value === undefined) throw new Error("A node is missing its in-degree.");
  return value;
}

function snapshotDegrees(
  nodes: readonly string[],
  indegree: ReadonlyMap<string, number>,
): readonly TopologicalSortDegree[] {
  if (nodes.length === 0) return NO_DEGREES;
  return Object.freeze(
    nodes.map((node) =>
      Object.freeze({
        node,
        inDegree: degreeOf(indegree, node),
      }),
    ),
  );
}

function snapshotNodes(nodes: readonly string[]): readonly string[] {
  if (nodes.length === 0) return NO_NODES;
  return Object.freeze(nodes.slice());
}

function remainingOf(nodes: readonly string[], ordered: ReadonlySet<string>): readonly string[] {
  const leftover = nodes.filter((node) => !ordered.has(node));
  return snapshotNodes(leftover);
}

function edgeKey(from: string, to: string): string {
  return `${from}\0${to}`;
}

function step(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
  action: TopologicalSortAction,
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): TopologicalSortStep {
  return {
    nodes,
    edges,
    action,
    node,
    from,
    inDegree,
    degrees,
    queue,
    order,
    remaining,
    line: codeLine(TOPOLOGICAL_SORT_CODE, TOPOLOGICAL_SORT_LINE[action]),
    message: describe(nodes, edges, action, node, from, inDegree, degrees, queue, order, remaining),
  };
}

function describe(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
  action: TopologicalSortAction,
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  assertGraph(nodes, edges, degrees, queue, order, remaining);
  switch (action) {
    case "degrees":
      return describeDegrees(node, from, inDegree, degrees, queue, order, remaining);
    case "ready":
      return describeReady(nodes, node, from, inDegree, degrees, queue, order, remaining);
    case "dequeue":
      return describeDequeue(node, from, inDegree, degrees, queue, order, remaining);
    case "decrement":
      return describeDecrement(edges, node, from, inDegree, degrees, queue, order, remaining);
    case "enqueue":
      return describeEnqueue(node, from, inDegree, degrees, queue, order, remaining);
    case "done":
      return describeDone(nodes, node, from, inDegree, queue, order, remaining);
    case "cycle":
      return describeCycle(node, from, inDegree, degrees, queue, order, remaining);
    default: {
      const unexpected: never = action;
      throw new Error(`Unexpected topological sort action: ${String(unexpected)}`);
    }
  }
}

function describeDegrees(
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  assertIdle(node, from, inDegree);
  if (queue.length !== 0) throw new RangeError("An in-degree step already fills the ready queue.");
  if (order.length !== 0) throw new RangeError("An in-degree step already starts the order.");
  if (remaining.length !== degrees.length) {
    throw new RangeError("An in-degree step leaves a node out of the remaining nodes.");
  }
  return `Count the in-degree of each node: ${degreePhrase(degrees)}. The queue is empty, and the order is empty.`;
}

function describeReady(
  nodes: readonly string[],
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  assertIdle(node, from, inDegree);
  if (order.length !== 0) throw new RangeError("A ready step already starts the order.");
  if (remaining.length !== nodes.length) {
    throw new RangeError("A ready step leaves a node out of the remaining nodes.");
  }
  const zeros = degrees.filter((entry) => entry.inDegree === 0).map((entry) => entry.node);
  if (queue.length !== zeros.length || queue.some((label, index) => label !== zeros[index])) {
    throw new RangeError("A ready step does not enqueue every node with in-degree 0 in node order.");
  }
  if (queue.length === 0) {
    return "No node has in-degree 0. The queue is empty, and the order is empty.";
  }
  return `Enqueue every node with in-degree 0: ${formatNodes(queue)}. The queue is ${queuePhrase(queue)}, and the order is empty.`;
}

function describeDequeue(
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  if (from !== null) throw new RangeError("A dequeue step names a source node.");
  if (inDegree !== null) throw new RangeError("A dequeue step names an in-degree.");
  const taken = requireNode(node);
  const last = order[order.length - 1];
  if (last === undefined || last !== taken) {
    throw new RangeError("A dequeue step does not append its node to the order.");
  }
  if (queue.includes(taken) || remaining.includes(taken)) {
    throw new RangeError("A dequeue step leaves its node waiting.");
  }
  if (degreeIn(degrees, taken) !== 0) {
    throw new RangeError("A dequeue step takes a node that still has incoming edges.");
  }
  return `Dequeue ${taken} and append it to the order. The queue is ${queuePhrase(queue)}, and the order is ${orderPhrase(order)}.`;
}

function describeDecrement(
  edges: readonly TopologicalSortEdge[],
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  const neighbor = requireNode(node);
  const source = requireFrom(from);
  const value = requireDegree(inDegree);
  const last = order[order.length - 1];
  if (last === undefined || last !== source) {
    throw new RangeError("A decrement step does not follow the node just dequeued.");
  }
  if (!hasEdge(edges, source, neighbor)) {
    throw new RangeError("A decrement step is not along an outgoing edge.");
  }
  if (degreeIn(degrees, neighbor) !== value) {
    throw new RangeError("A decrement step does not record the neighbor's in-degree.");
  }
  if (order.includes(neighbor) || queue.includes(neighbor)) {
    throw new RangeError("A decrement step changes a node that is already ready or ordered.");
  }
  if (!remaining.includes(neighbor)) {
    throw new RangeError("A decrement step leaves its neighbor out of the remaining nodes.");
  }
  return `Decrement ${neighbor} to in-degree ${String(value)}. The queue is ${queuePhrase(queue)}, and the order is ${orderPhrase(order)}.`;
}

function describeEnqueue(
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  const neighbor = requireNode(node);
  const source = requireFrom(from);
  if (requireDegree(inDegree) !== 0) {
    throw new RangeError("An enqueue step does not wait for in-degree 0.");
  }
  const last = order[order.length - 1];
  if (last === undefined || last !== source) {
    throw new RangeError("An enqueue step does not follow the node just dequeued.");
  }
  const back = queue[queue.length - 1];
  if (back === undefined || back !== neighbor) {
    throw new RangeError("An enqueue step does not add its node to the back of the queue.");
  }
  if (degreeIn(degrees, neighbor) !== 0) {
    throw new RangeError("An enqueue step queues a node that still has incoming edges.");
  }
  if (order.includes(neighbor) || !remaining.includes(neighbor)) {
    throw new RangeError("An enqueue step queues a node that is already ordered.");
  }
  return `Enqueue ${neighbor}. Its in-degree is 0. The queue is ${queuePhrase(queue)}, and the order is ${orderPhrase(order)}.`;
}

function describeDone(
  nodes: readonly string[],
  node: string | null,
  from: string | null,
  inDegree: number | null,
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  assertIdle(node, from, inDegree);
  if (queue.length !== 0) throw new RangeError("A done step still has nodes waiting.");
  if (remaining.length !== 0) throw new RangeError("A done step leaves a node out of the order.");
  if (order.length !== nodes.length) throw new RangeError("A done step does not order every node.");
  if (order.length === 0) return "There are no nodes, so the order is empty.";
  return `Every node is in the order: ${formatNodes(order)}.`;
}

function describeCycle(
  node: string | null,
  from: string | null,
  inDegree: number | null,
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): string {
  assertIdle(node, from, inDegree);
  if (queue.length !== 0) throw new RangeError("A cycle step still has nodes waiting.");
  if (remaining.length === 0) throw new RangeError("A cycle step has no remaining nodes.");
  for (const label of remaining) {
    if (!(degreeIn(degrees, label) > 0)) {
      throw new RangeError("A cycle step leaves a remaining node with in-degree 0.");
    }
  }
  const verb = remaining.length === 1 ? "has" : "have";
  return `The queue is empty, and ${formatNodes(remaining)} still ${verb} in-degree above 0. Those remaining nodes form a cycle. The order so far is ${orderPhrase(order)}.`;
}

function assertGraph(
  nodes: readonly string[],
  edges: readonly TopologicalSortEdge[],
  degrees: readonly TopologicalSortDegree[],
  queue: readonly string[],
  order: readonly string[],
  remaining: readonly string[],
): void {
  if (degrees.length !== nodes.length) throw new RangeError("A step is missing a node's in-degree.");
  assertUnique(nodes, "node");
  assertUnique(queue, "queued node");
  assertUnique(order, "ordered node");
  assertUnique(remaining, "remaining node");
  const known = new Set(nodes);
  for (let index = 0; index < nodes.length; index += 1) {
    const label = nodes[index];
    const entry = degrees[index];
    if (label === undefined || entry === undefined || entry.node !== label) {
      throw new RangeError("A step does not keep in-degrees in node order.");
    }
    if (!Number.isInteger(entry.inDegree) || entry.inDegree < 0) {
      throw new RangeError("A step records an in-degree that is not a whole number.");
    }
  }
  for (const edge of edges) {
    if (!known.has(edge[0]) || !known.has(edge[1])) {
      throw new RangeError("A step names an edge outside the nodes.");
    }
  }
  const ordered = new Set(order);
  const waiting = new Set(queue);
  for (const label of queue) {
    if (!known.has(label)) throw new RangeError("A queued node is not in the graph.");
    if (ordered.has(label)) throw new RangeError("A node is in the queue and the order.");
    if (degreeIn(degrees, label) !== 0) throw new RangeError("A queued node still has incoming edges.");
  }
  for (const label of order) {
    if (!known.has(label)) throw new RangeError("An ordered node is not in the graph.");
  }
  const leftover = nodes.filter((label) => !ordered.has(label));
  if (leftover.length !== remaining.length || leftover.some((label, index) => label !== remaining[index])) {
    throw new RangeError("The remaining nodes are not the nodes still missing from the order.");
  }
  for (const label of remaining) {
    if (waiting.has(label) && degreeIn(degrees, label) !== 0) {
      throw new RangeError("A remaining queued node still has incoming edges.");
    }
  }
}

function assertIdle(node: string | null, from: string | null, inDegree: number | null): void {
  if (node !== null) throw new RangeError("This step names a node.");
  if (from !== null) throw new RangeError("This step names a source node.");
  if (inDegree !== null) throw new RangeError("This step names an in-degree.");
}

function assertUnique(nodes: readonly string[], label: string): void {
  const seen = new Set<string>();
  for (const node of nodes) {
    if (seen.has(node)) throw new RangeError(`A topological sort step repeats a ${label}.`);
    seen.add(node);
  }
}

function degreeIn(degrees: readonly TopologicalSortDegree[], node: string): number {
  const entry = degrees.find((item) => item.node === node);
  if (entry === undefined) throw new RangeError("A topological sort step is missing a node's in-degree.");
  return entry.inDegree;
}

function hasEdge(edges: readonly TopologicalSortEdge[], from: string, to: string): boolean {
  return edges.some((edge) => edge[0] === from && edge[1] === to);
}

function requireNode(node: string | null): string {
  if (node === null) throw new RangeError("A topological sort step is missing its node.");
  return node;
}

function requireFrom(from: string | null): string {
  if (from === null) throw new RangeError("A topological sort step is missing its source node.");
  return from;
}

function requireDegree(inDegree: number | null): number {
  if (inDegree === null || !Number.isInteger(inDegree) || inDegree < 0) {
    throw new RangeError("A topological sort step is missing its in-degree.");
  }
  return inDegree;
}

function degreePhrase(degrees: readonly TopologicalSortDegree[]): string {
  if (degrees.length === 0) return "none";
  return degrees.map((entry) => `${entry.node} ${String(entry.inDegree)}`).join(", ");
}

function queuePhrase(queue: readonly string[]): string {
  if (queue.length === 0) return "empty";
  if (queue.length === 1) return only(queue);
  return `${formatNodes(queue)}, front to back`;
}

function orderPhrase(order: readonly string[]): string {
  if (order.length === 0) return "empty";
  return formatNodes(order);
}

function only(queue: readonly string[]): string {
  const node = queue[0];
  if (node === undefined) throw new RangeError("A queued node is missing.");
  return node;
}

function formatNodes(nodes: readonly string[]): string {
  return nodes.join(", ");
}
