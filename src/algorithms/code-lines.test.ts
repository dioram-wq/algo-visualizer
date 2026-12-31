import { describe, expect, it } from "vitest";
import { codeLine, highlightedLine, type CodeListing } from "../code-panel.ts";
import {
  BINARY_SEARCH_CODE,
  binarySearchSteps,
  type BinarySearchComparison,
} from "./binary-search.ts";
import {
  BUBBLE_SORT_CODE,
  bubbleSortSteps,
  type BubbleSortAction,
} from "./bubble-sort.ts";
import {
  INSERTION_SORT_CODE,
  insertionSortSteps,
  type InsertionSortAction,
} from "./insertion-sort.ts";
import { BST_CODE, bstSteps, type BstAction, type BstOperation, type BstStep } from "./bst.ts";
import {
  HEAP_CODE,
  heapSteps,
  type HeapAction,
  type HeapOperation,
  type HeapStep,
} from "./heap.ts";
import {
  GRID_BFS_CODE,
  gridBfsSteps,
  type GridBfsAction,
  type GridBfsStep,
  type GridCell,
  type GridPoint,
} from "./grid-bfs.ts";
import {
  GRID_DFS_CODE,
  gridDfsSteps,
  type GridDfsAction,
  type GridDfsStep,
} from "./grid-dfs.ts";
import {
  GRID_DIJKSTRA_CODE,
  gridDijkstraSteps,
  type GridDijkstraAction,
  type GridDijkstraStep,
} from "./grid-dijkstra.ts";
import {
  GRID_ASTAR_CODE,
  gridAstarSteps,
  type GridAstarAction,
  type GridAstarStep,
} from "./grid-astar.ts";
import {
  TOPOLOGICAL_SORT_CODE,
  topologicalSortSteps,
  type TopologicalSortAction,
  type TopologicalSortEdge,
  type TopologicalSortStep,
} from "./topological-sort.ts";
import {
  LINKED_LIST_CODE,
  linkedListSteps,
  type LinkedListAction,
  type LinkedListOperation,
  type LinkedListStep,
} from "./linked-list.ts";
import { MERGE_SORT_CODE, mergeSortSteps, type MergeSortAction } from "./merge-sort.ts";
import {
  QUICKSORT_CODE,
  quickSortSteps,
  type QuickSortAction,
  type QuickSortStep,
} from "./quicksort.ts";
import {
  SELECTION_SORT_CODE,
  selectionSortSteps,
  type SelectionSortAction,
  type SelectionSortStep,
} from "./selection-sort.ts";
import {
  QUEUE_CODE,
  queueSteps,
  type QueueAction,
  type QueueOperation,
  type QueueStep,
} from "./queue.ts";
import {
  STACK_CODE,
  stackSteps,
  type StackAction,
  type StackOperation,
  type StackStep,
} from "./stack.ts";

const BINARY_SEARCH_TEXT: Record<BinarySearchComparison, string> = {
  init: "low <- 0, high <- n - 1",
  equal: "    if a[mid] = target then return mid",
  less: "    if a[mid] < target then low <- mid + 1",
  greater: "    else high <- mid - 1",
  absent: "return not found",
};

const BUBBLE_SORT_TEXT: Record<BubbleSortAction, string> = {
  start: "for i <- 0 to n - 2",
  compare: "        if a[j] > a[j + 1]",
  swap: "            swap a[j] and a[j + 1]",
  pass: "    the value at n - i - 1 is in its final place",
  early: "    if not swapped then the array is sorted",
  done: "the array is sorted",
};

const INSERTION_SORT_TEXT: Record<InsertionSortAction, string> = {
  start: "for i <- 1 to n - 1",
  compare: "    while j > 0 and a[j - 1] > a[j]",
  swap: "        swap a[j - 1] and a[j]",
  done: "the array is sorted",
};

const MERGE_SORT_TEXT: Record<MergeSortAction, string> = {
  start: "mergeSort(a, low, high)",
  split: "    mid <- floor((low + high) / 2)",
  compare: "        take the smaller front",
  write: "    write the merged run back into a",
  done: "the array is sorted",
};

const QUICKSORT_TEXT: Record<QuickSortAction, string> = {
  start: "quickSort(a, low, high)",
  pivot: "    pivot <- a[high]",
  compare: "        if a[scan] <= pivot",
  swap: "            swap a[store] and a[scan]",
  place: "    pivot is in its final position",
  done: "the array is sorted",
};

const SELECTION_SORT_TEXT: Record<SelectionSortAction, string> = {
  start: "for i <- 0 to n - 2",
  min: "    min <- i",
  compare: "        if a[j] < a[min]",
  swap: "    swap a[i] and a[min]",
  done: "the array is sorted",
};

const SELECTION_SORT_UPDATE_MIN = "            min <- j";

const QUICKSORT_PIVOT_SWAP = "    swap a[store] and a[high]";

const STACK_TEXT: Record<Exclude<StackAction, "underflow">, string> = {
  start: "start with the stack",
  push: "    a[top] <- x",
  pop: "    remove a[top]",
  peek: "    return a[top]",
};

const STACK_POP_UNDERFLOW = "    if pop and the stack is empty then underflow";
const STACK_PEEK_UNDERFLOW = "    if peek and the stack is empty then underflow";

const QUEUE_TEXT: Record<Exclude<QueueAction, "underflow">, string> = {
  start: "start with the queue",
  enqueue: "    add x at the back",
  dequeue: "    remove the front",
  peek: "    return the front",
};

const QUEUE_DEQUEUE_UNDERFLOW = "    if dequeue and the queue is empty then underflow";
const QUEUE_PEEK_UNDERFLOW = "    if peek and the queue is empty then underflow";

const LINKED_LIST_TEXT: Record<Exclude<LinkedListAction, "not-found">, string> = {
  start: "start with the list",
  "insert-head": "    head <- node",
  "insert-tail": "    tail.next <- node",
  search: "    return the node",
  delete: "    unlink the node",
};

const LINKED_LIST_SEARCH_MISS = "    if search and x is missing then not found";
const LINKED_LIST_DELETE_MISS = "    if delete and x is missing then not found";

const BST_START = "start with an empty tree";
const BST_ROOT_INSERT = "    root <- node";

const BST_INSERT_TEXT: Record<"compare" | "go-left" | "go-right" | "insert" | "duplicate", string> = {
  compare: "    if insert then compare x with the node",
  "go-left": "    if insert then go left",
  "go-right": "    if insert then go right",
  insert: "    insert the node",
  duplicate: "    the duplicate is not inserted",
};

const BST_SEARCH_TEXT: Record<"compare" | "go-left" | "go-right" | "found", string> = {
  compare: "    if search then compare x with the node",
  "go-left": "    if search then go left",
  "go-right": "    if search then go right",
  found: "    return the node",
};

const BST_EMPTY_MISS = "    if search and the tree is empty then not found";
const BST_SEARCH_MISS = "    if search and the child is missing then not found";

const HEAP_TEXT: Record<Exclude<HeapAction, "compare" | "swap" | "underflow">, string> = {
  start: "start with the heap",
  insert: "    append x",
  "extract-min": "    remove the root",
  "last-to-root": "    move the last value to the root",
  peek: "    return the root",
};

const HEAP_SIFT_UP_COMPARE = "    while x < parent";
const HEAP_SIFT_UP_SWAP = "        swap x with its parent";
const HEAP_CHILDREN_COMPARE = "    compare the two children";
const HEAP_SIFT_DOWN_COMPARE = "    while parent > smaller child";
const HEAP_SIFT_DOWN_SWAP = "        swap parent with that child";
const HEAP_EXTRACT_UNDERFLOW = "    if extract-min and the heap is empty then underflow";
const HEAP_PEEK_UNDERFLOW = "    if peek and the heap is empty then underflow";

const GRID_BFS_TEXT: Record<Exclude<GridBfsAction, "enqueue">, string> = {
  visit: "        dequeue the front",
  found: "        if the cell is the goal then return the shortest path",
  "no-path": "    there is no path",
};

const GRID_BFS_START_ENQUEUE = "    enqueue the start";
const GRID_BFS_NEIGHBOR_ENQUEUE = "            enqueue that neighbor";

const GRID_DFS_TEXT: Record<Exclude<GridDfsAction, "push">, string> = {
  visit: "        pop the top",
  found: "        if the cell is the goal then return the path",
  backtrack: "        if the cell is not a child of the cell just visited then backtrack",
  "no-path": "    there is no path",
};

const GRID_DFS_START_PUSH = "    push the start";
const GRID_DFS_NEIGHBOR_PUSH = "            push that neighbor";

const GRID_DIJKSTRA_TEXT: Record<GridDijkstraAction, string> = {
  insert: "    insert the start at distance 0",
  settle: "        settle the closest cell",
  found: "        if the cell is the goal then return the lowest-cost path",
  relax: "                relax that neighbor",
  "no-path": "    there is no path",
};

const GRID_ASTAR_TEXT: Record<GridAstarAction, string> = {
  insert: "    insert the start with g 0",
  settle: "        settle the cell with the lowest f",
  found: "        if the cell is the goal then return the lowest-cost path",
  relax: "                relax that neighbor",
  "no-path": "    there is no path",
};

const TOPOLOGICAL_SORT_TEXT: Record<TopologicalSortAction, string> = {
  degrees: "    count the in-degree of each node",
  ready: "    enqueue every node with in-degree 0",
  dequeue: "        dequeue a node and append it to the order",
  decrement: "            decrement that neighbor's in-degree",
  enqueue: "            if the in-degree is 0 then enqueue that neighbor",
  done: "    if every node is in the order then return the order",
  cycle: "    the remaining nodes form a cycle",
};

/** The opening minimum of a pass and a later update are different lines. */
function selectionSortLineText(step: SelectionSortStep): string {
  if (step.action === "min" && step.minIndex !== null && step.minIndex !== step.sortedPrefix) {
    return SELECTION_SORT_UPDATE_MIN;
  }
  return SELECTION_SORT_TEXT[step.action];
}

/** A scan swap leaves the pivot at the end. Seating it records the pivot on the left. */
function quickSortLineText(step: QuickSortStep): string {
  if (step.action === "swap" && step.pivot !== null && step.pivot === step.left) {
    return QUICKSORT_PIVOT_SWAP;
  }
  return QUICKSORT_TEXT[step.action];
}

/** An empty pop and an empty peek are different lines of the same action. */
function stackLineText(step: StackStep): string {
  if (step.action === "underflow") {
    if (step.operation?.op === "pop") return STACK_POP_UNDERFLOW;
    if (step.operation?.op === "peek") return STACK_PEEK_UNDERFLOW;
    throw new Error("An underflow step is missing its operation.");
  }
  return STACK_TEXT[step.action];
}

/** An empty dequeue and an empty peek are different lines of the same action. */
function queueLineText(step: QueueStep): string {
  if (step.action === "underflow") {
    if (step.operation?.op === "dequeue") return QUEUE_DEQUEUE_UNDERFLOW;
    if (step.operation?.op === "peek") return QUEUE_PEEK_UNDERFLOW;
    throw new Error("An underflow step is missing its operation.");
  }
  return QUEUE_TEXT[step.action];
}

/** A search miss and a delete miss are different lines of the same action. */
function linkedListLineText(step: LinkedListStep): string {
  if (step.action === "not-found") {
    if (step.operation?.op === "search") return LINKED_LIST_SEARCH_MISS;
    if (step.operation?.op === "delete") return LINKED_LIST_DELETE_MISS;
    throw new Error("A not-found step is missing its operation.");
  }
  return LINKED_LIST_TEXT[step.action];
}

/**
 * Insert and search use different lines for the shared walk. A root insert
 * and a child insert are different lines, and an empty-tree miss and a
 * missing-child miss are different lines.
 */
function bstLineText(step: BstStep): string {
  if (step.action === "start") return BST_START;
  if (step.operation?.op === "insert") {
    if (step.action === "insert" && step.side === null) return BST_ROOT_INSERT;
    if (
      step.action === "compare" ||
      step.action === "go-left" ||
      step.action === "go-right" ||
      step.action === "insert" ||
      step.action === "duplicate"
    ) {
      return BST_INSERT_TEXT[step.action];
    }
    throw new Error("An insert step has an unexpected action.");
  }
  if (step.operation?.op === "search") {
    if (step.action === "not-found") {
      return step.nodeId === null ? BST_EMPTY_MISS : BST_SEARCH_MISS;
    }
    if (
      step.action === "compare" ||
      step.action === "go-left" ||
      step.action === "go-right" ||
      step.action === "found"
    ) {
      return BST_SEARCH_TEXT[step.action];
    }
    throw new Error("A search step has an unexpected action.");
  }
  throw new Error("A binary search tree step is missing its operation.");
}

/**
 * A sift-up comparison, a comparison of the two children, and a sift-down
 * comparison are different lines, and so are the two swaps. An empty
 * extract-min and an empty peek are different lines.
 */
function heapLineText(step: HeapStep): string {
  if (step.action === "underflow") {
    if (step.operation?.op === "extract-min") return HEAP_EXTRACT_UNDERFLOW;
    if (step.operation?.op === "peek") return HEAP_PEEK_UNDERFLOW;
    throw new Error("An underflow step is missing its operation.");
  }
  if (step.action === "compare") {
    if (step.against === "parent") return HEAP_SIFT_UP_COMPARE;
    if (step.against === "children") return HEAP_CHILDREN_COMPARE;
    if (step.against === "child") return HEAP_SIFT_DOWN_COMPARE;
    throw new Error("A comparison step is missing its direction.");
  }
  if (step.action === "swap") {
    if (step.against === "parent") return HEAP_SIFT_UP_SWAP;
    if (step.against === "child") return HEAP_SIFT_DOWN_SWAP;
    throw new Error("A swap step is missing its direction.");
  }
  return HEAP_TEXT[step.action];
}

/** The opening enqueue and a later neighbor are different lines of the same action. */
function gridBfsLineText(step: GridBfsStep): string {
  if (step.action === "enqueue") {
    return step.visited.length === 0 ? GRID_BFS_START_ENQUEUE : GRID_BFS_NEIGHBOR_ENQUEUE;
  }
  return GRID_BFS_TEXT[step.action];
}

/** The opening push and a later neighbor are different lines of the same action. */
function gridDfsLineText(step: GridDfsStep): string {
  if (step.action === "push") {
    return step.visited.length === 0 ? GRID_DFS_START_PUSH : GRID_DFS_NEIGHBOR_PUSH;
  }
  return GRID_DFS_TEXT[step.action];
}

/** Insert, settle, goal, relax, and an empty frontier are different lines. */
function gridDijkstraLineText(step: GridDijkstraStep): string {
  return GRID_DIJKSTRA_TEXT[step.action];
}

/** Insert, settle, goal, relax, and an empty frontier are different lines. */
function gridAstarLineText(step: GridAstarStep): string {
  return GRID_ASTAR_TEXT[step.action];
}

/** Count, ready, dequeue, decrement, enqueue, finish, and cycle are different lines. */
function topologicalSortLineText(step: TopologicalSortStep): string {
  return TOPOLOGICAL_SORT_TEXT[step.action];
}

function topoEdge(from: string, to: string): TopologicalSortEdge {
  return [from, to];
}

function gridCells(rows: readonly string[]): GridCell[][] {
  return rows.map((row) =>
    [...row].map((symbol) => {
      if (symbol === ".") return "open";
      if (symbol === "#") return "wall";
      throw new Error(`Unexpected grid symbol ${symbol}.`);
    }),
  );
}

function gridAt(row: number, column: number): GridPoint {
  return { row, column };
}

function expectLine(listing: CodeListing, line: number, text: string) {
  expect(listing.lines[line]).toBe(text);
  expect(line).toBe(codeLine(listing, line));
  expect(highlightedLine(listing, line)).toBe(line);
}

describe("binary search step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...BINARY_SEARCH_CODE.lines]).toEqual([
      "low <- 0, high <- n - 1",
      "while low <= high",
      "    mid <- floor((low + high) / 2)",
      "    if a[mid] = target then return mid",
      "    if a[mid] < target then low <- mid + 1",
      "    else high <- mid - 1",
      "return not found",
    ]);
  });

  it("points a miss at setup, the high branch, the low branch, then not found", () => {
    const steps = binarySearchSteps([1, 4, 9, 16], 3);
    expect(steps.map((step) => step.comparison)).toEqual(["init", "greater", "less", "absent"]);
    for (const step of steps) {
      expectLine(BINARY_SEARCH_CODE, step.line, BINARY_SEARCH_TEXT[step.comparison]);
    }
  });

  it("points a match at the return line", () => {
    const steps = binarySearchSteps([1, 4, 9, 16], 16);
    const found = steps.find((step) => step.comparison === "equal");
    expect(found).toBeDefined();
    expectLine(BINARY_SEARCH_CODE, found?.line ?? -1, BINARY_SEARCH_TEXT.equal);
  });

  it("points an empty array at not found", () => {
    const steps = binarySearchSteps([], 4);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.comparison).toBe("absent");
    expectLine(BINARY_SEARCH_CODE, steps[0]?.line ?? -1, BINARY_SEARCH_TEXT.absent);
  });

  it("keeps every probe inside the listing", () => {
    const values = [2, 5, 8, 12, 16, 23, 38, 56];
    for (const target of [-1, 2, 12, 23, 56, 90]) {
      const steps = binarySearchSteps(values, target);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(BINARY_SEARCH_CODE, step.line, BINARY_SEARCH_TEXT[step.comparison]);
      }
    }
  });
});

describe("bubble sort step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...BUBBLE_SORT_CODE.lines]).toEqual([
      "for i <- 0 to n - 2",
      "    swapped <- false",
      "    for j <- 0 to n - i - 2",
      "        if a[j] > a[j + 1]",
      "            swap a[j] and a[j + 1]",
      "            swapped <- true",
      "    if not swapped then the array is sorted",
      "    the value at n - i - 1 is in its final place",
      "the array is sorted",
    ]);
  });

  it("points start, each comparison, each swap, a pass end, an early exit, and the finish at their lines", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "compare",
      "swap",
      "compare",
      "swap",
      "pass",
      "compare",
      "early",
      "done",
    ]);
    const ordered = steps.filter((step) => step.action === "compare" && step.outOfOrder === false);
    const swapped = steps.filter((step) => step.action === "compare" && step.outOfOrder === true);
    expect(ordered.length).toBeGreaterThan(0);
    expect(swapped.length).toBeGreaterThan(0);
    expect(steps.find((step) => step.action === "pass")?.line).not.toBe(
      steps.find((step) => step.action === "early")?.line,
    );
    for (const step of steps) {
      expectLine(BUBBLE_SORT_CODE, step.line, BUBBLE_SORT_TEXT[step.action]);
    }
  });

  it("points an already sorted array at the early-exit line after the first pass", () => {
    const steps = bubbleSortSteps([1, 2, 3, 4]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "compare",
      "compare",
      "compare",
      "early",
      "done",
    ]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(steps.some((step) => step.action === "pass")).toBe(false);
    for (const step of steps) {
      expectLine(BUBBLE_SORT_CODE, step.line, BUBBLE_SORT_TEXT[step.action]);
    }
    expect(steps.find((step) => step.action === "early")?.line).not.toBe(steps.at(-1)?.line);
  });

  it("points an empty array and a single value at the finished line", () => {
    for (const input of [[], [7]]) {
      const steps = bubbleSortSteps(input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("done");
      expectLine(BUBBLE_SORT_CODE, steps[0]?.line ?? -1, BUBBLE_SORT_TEXT.done);
    }
  });

  it("keeps every action inside the listing", () => {
    const samples = [[], [1], [1, 2, 3, 4], [4, 3, 2, 1], [5, 2, 4, 6, 1, 3], [2, 2, 1], [3, 1, 2]];
    let sawPass = false;
    let sawEarly = false;
    let sawSwap = false;
    for (const input of samples) {
      const steps = bubbleSortSteps(input);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(BUBBLE_SORT_CODE, step.line, BUBBLE_SORT_TEXT[step.action]);
        if (step.action === "pass") sawPass = true;
        if (step.action === "early") sawEarly = true;
        if (step.action === "swap") sawSwap = true;
      }
    }
    expect(sawPass).toBe(true);
    expect(sawEarly).toBe(true);
    expect(sawSwap).toBe(true);
  });
});

describe("insertion sort step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...INSERTION_SORT_CODE.lines]).toEqual([
      "for i <- 1 to n - 1",
      "    j <- i",
      "    while j > 0 and a[j - 1] > a[j]",
      "        swap a[j - 1] and a[j]",
      "        j <- j - 1",
      "the array is sorted",
    ]);
  });

  it("points start, each comparison, each swap, and the finish at their lines", () => {
    const steps = insertionSortSteps([3, 1, 2]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "compare",
      "swap",
      "compare",
      "swap",
      "compare",
      "done",
    ]);
    const ordered = steps.filter((step) => step.action === "compare" && step.outOfOrder === false);
    const swapped = steps.filter((step) => step.action === "compare" && step.outOfOrder === true);
    expect(ordered.length).toBeGreaterThan(0);
    expect(swapped.length).toBeGreaterThan(0);
    for (const step of steps) {
      expectLine(INSERTION_SORT_CODE, step.line, INSERTION_SORT_TEXT[step.action]);
    }
  });

  it("points an empty array and a single value at the finished line", () => {
    for (const input of [[], [7]]) {
      const steps = insertionSortSteps(input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("done");
      expectLine(INSERTION_SORT_CODE, steps[0]?.line ?? -1, INSERTION_SORT_TEXT.done);
    }
  });

  it("keeps every action inside the listing", () => {
    const samples = [[], [1], [1, 2, 3, 4], [3, 2, 1], [5, 2, 4, 6, 1, 3], [2, 2, 1]];
    for (const input of samples) {
      const steps = insertionSortSteps(input);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(INSERTION_SORT_CODE, step.line, INSERTION_SORT_TEXT[step.action]);
      }
    }
  });
});

describe("merge sort step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...MERGE_SORT_CODE.lines]).toEqual([
      "mergeSort(a, low, high)",
      "    if low >= high then return",
      "    mid <- floor((low + high) / 2)",
      "    mergeSort(a, low, mid)",
      "    mergeSort(a, mid + 1, high)",
      "    while both halves remain",
      "        take the smaller front",
      "    write the merged run back into a",
      "the array is sorted",
    ]);
  });

  it("points start, each split, each comparison, each write, and the finish at their lines", () => {
    const steps = mergeSortSteps([3, 1, 2]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "split",
      "split",
      "compare",
      "write",
      "write",
      "compare",
      "compare",
      "write",
      "write",
      "write",
      "done",
    ]);
    const taken = steps.filter((step) => step.action === "compare").map((step) => step.taken);
    expect(taken).toEqual(["right", "left", "right"]);
    for (const step of steps) {
      expectLine(MERGE_SORT_CODE, step.line, MERGE_SORT_TEXT[step.action]);
    }
  });

  it("points an empty array and a single value at the finished line", () => {
    for (const input of [[], [7]]) {
      const steps = mergeSortSteps(input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("done");
      expectLine(MERGE_SORT_CODE, steps[0]?.line ?? -1, MERGE_SORT_TEXT.done);
    }
  });

  it("keeps every action inside the listing", () => {
    const samples = [[], [1], [1, 2, 3, 4], [3, 2, 1], [5, 2, 4, 6, 1, 3], [2, 2, 1]];
    for (const input of samples) {
      const steps = mergeSortSteps(input);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(MERGE_SORT_CODE, step.line, MERGE_SORT_TEXT[step.action]);
      }
    }
  });
});

describe("quicksort step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...QUICKSORT_CODE.lines]).toEqual([
      "quickSort(a, low, high)",
      "    if low >= high then return",
      "    pivot <- a[high]",
      "    store <- low",
      "    for scan <- low to high - 1",
      "        if a[scan] <= pivot",
      "            swap a[store] and a[scan]",
      "    swap a[store] and a[high]",
      "    pivot is in its final position",
      "    quickSort(a, low, store - 1)",
      "    quickSort(a, store + 1, high)",
      "the array is sorted",
    ]);
  });

  it("points a scan swap and the swap that seats the pivot at different lines", () => {
    const steps = quickSortSteps([3, 1, 2]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "pivot",
      "compare",
      "compare",
      "swap",
      "swap",
      "place",
      "done",
    ]);
    const scan = steps[4];
    const seated = steps[5];
    expect(scan?.action).toBe("swap");
    expect(scan?.left).toBe(0);
    expect(scan?.right).toBe(1);
    expect(scan?.pivot).not.toBe(scan?.left);
    expect(seated?.action).toBe("swap");
    expect(seated?.pivot).toBe(seated?.left);
    expect(seated?.right).toBe(2);
    for (const step of steps) {
      expectLine(QUICKSORT_CODE, step.line, quickSortLineText(step));
    }
    expect(scan?.line).not.toBe(seated?.line);
  });

  it("points a pivot that is already last at the final-position line, with no swap", () => {
    const steps = quickSortSteps([1, 2, 3]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    const placed = steps.filter((step) => step.action === "place");
    expect(placed.length).toBeGreaterThan(0);
    for (const step of steps) {
      expectLine(QUICKSORT_CODE, step.line, quickSortLineText(step));
    }
  });

  it("points an empty array and a single value at the finished line", () => {
    for (const input of [[], [7]]) {
      const steps = quickSortSteps(input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("done");
      expectLine(QUICKSORT_CODE, steps[0]?.line ?? -1, QUICKSORT_TEXT.done);
    }
  });

  it("keeps every action inside the listing", () => {
    const samples = [[], [1], [1, 2, 3, 4], [3, 2, 1], [5, 2, 4, 6, 1, 3], [2, 2, 1], [2, 3, 1]];
    let sawScanSwap = false;
    let sawPivotSwap = false;
    for (const input of samples) {
      const steps = quickSortSteps(input);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(QUICKSORT_CODE, step.line, quickSortLineText(step));
        if (step.action === "swap" && step.pivot === step.left) sawPivotSwap = true;
        if (step.action === "swap" && step.pivot !== step.left) sawScanSwap = true;
      }
    }
    expect(sawScanSwap).toBe(true);
    expect(sawPivotSwap).toBe(true);
  });
});

describe("selection sort step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...SELECTION_SORT_CODE.lines]).toEqual([
      "for i <- 0 to n - 2",
      "    min <- i",
      "    for j <- i + 1 to n - 1",
      "        if a[j] < a[min]",
      "            min <- j",
      "    swap a[i] and a[min]",
      "the array is sorted",
    ]);
  });

  it("points start, each minimum, each comparison, each swap, and the finish at their lines", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "min",
      "compare",
      "min",
      "compare",
      "swap",
      "min",
      "compare",
      "min",
      "swap",
      "done",
    ]);
    const opening = steps.filter((step) => step.action === "min" && step.minIndex === step.sortedPrefix);
    const updated = steps.filter((step) => step.action === "min" && step.minIndex !== step.sortedPrefix);
    expect(opening.length).toBeGreaterThan(0);
    expect(updated.length).toBeGreaterThan(0);
    expect(opening[0]?.line).not.toBe(updated[0]?.line);
    for (const step of steps) {
      expectLine(SELECTION_SORT_CODE, step.line, selectionSortLineText(step));
    }
  });

  it("points an already seated minimum at the next pass, with no swap", () => {
    const steps = selectionSortSteps([1, 2, 3]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(steps.some((step) => step.action === "min" && step.minIndex !== step.sortedPrefix)).toBe(
      false,
    );
    for (const step of steps) {
      expectLine(SELECTION_SORT_CODE, step.line, selectionSortLineText(step));
    }
  });

  it("points an empty array and a single value at the finished line", () => {
    for (const input of [[], [7]]) {
      const steps = selectionSortSteps(input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("done");
      expectLine(SELECTION_SORT_CODE, steps[0]?.line ?? -1, SELECTION_SORT_TEXT.done);
    }
  });

  it("keeps every action inside the listing", () => {
    const samples = [[], [1], [1, 2, 3, 4], [4, 3, 2, 1], [5, 2, 4, 6, 1, 3], [2, 2, 1]];
    let sawOpeningMin = false;
    let sawUpdatedMin = false;
    let sawSwap = false;
    for (const input of samples) {
      const steps = selectionSortSteps(input);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(SELECTION_SORT_CODE, step.line, selectionSortLineText(step));
        if (step.action === "min" && step.minIndex === step.sortedPrefix) sawOpeningMin = true;
        if (step.action === "min" && step.minIndex !== step.sortedPrefix) sawUpdatedMin = true;
        if (step.action === "swap") sawSwap = true;
      }
    }
    expect(sawOpeningMin).toBe(true);
    expect(sawUpdatedMin).toBe(true);
    expect(sawSwap).toBe(true);
  });
});

describe("stack step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...STACK_CODE.lines]).toEqual([
      "start with the stack",
      "push(x)",
      "    a[top] <- x",
      "pop()",
      "    if pop and the stack is empty then underflow",
      "    remove a[top]",
      "peek()",
      "    if peek and the stack is empty then underflow",
      "    return a[top]",
    ]);
  });

  it("points start, each push, a peek, and each pop at their lines", () => {
    const steps = stackSteps([
      { op: "push", value: 4 },
      { op: "push", value: 9 },
      { op: "peek" },
      { op: "pop" },
      { op: "push", value: 2 },
      { op: "pop" },
      { op: "pop" },
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "push",
      "push",
      "peek",
      "pop",
      "push",
      "pop",
      "pop",
    ]);
    for (const step of steps) {
      expectLine(STACK_CODE, step.line, stackLineText(step));
    }
  });

  it("points an empty pop and an empty peek at different underflow lines", () => {
    const steps = stackSteps([{ op: "pop" }, { op: "peek" }]);
    expect(steps.map((step) => step.action)).toEqual(["start", "underflow", "underflow"]);
    expect(steps[1]?.operation).toEqual({ op: "pop" });
    expect(steps[2]?.operation).toEqual({ op: "peek" });
    for (const step of steps) {
      expectLine(STACK_CODE, step.line, stackLineText(step));
    }
    expect(steps[1]?.line).not.toBe(steps[2]?.line);
  });

  it("points an empty stack and a single starting value at the start line", () => {
    for (const input of [[], [7]]) {
      const steps = stackSteps([], input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("start");
      expectLine(STACK_CODE, steps[0]?.line ?? -1, STACK_TEXT.start);
    }
  });

  it("keeps every action inside the listing", () => {
    const scripts: { initial: readonly number[]; operations: readonly StackOperation[] }[] = [
      { initial: [], operations: [] },
      { initial: [7], operations: [] },
      { initial: [], operations: [{ op: "pop" }, { op: "peek" }] },
      {
        initial: [1, 4],
        operations: [{ op: "pop" }, { op: "peek" }, { op: "pop" }, { op: "pop" }],
      },
      {
        initial: [],
        operations: [
          { op: "push", value: 4 },
          { op: "push", value: 9 },
          { op: "peek" },
          { op: "pop" },
          { op: "push", value: 2 },
          { op: "pop" },
          { op: "pop" },
          { op: "peek" },
        ],
      },
    ];
    let sawPop = false;
    let sawPeek = false;
    let sawPopUnderflow = false;
    let sawPeekUnderflow = false;
    for (const script of scripts) {
      const steps = stackSteps(script.operations, script.initial);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(STACK_CODE, step.line, stackLineText(step));
        if (step.action === "pop") sawPop = true;
        if (step.action === "peek") sawPeek = true;
        if (step.action === "underflow" && step.operation?.op === "pop") sawPopUnderflow = true;
        if (step.action === "underflow" && step.operation?.op === "peek") sawPeekUnderflow = true;
      }
    }
    expect(sawPop).toBe(true);
    expect(sawPeek).toBe(true);
    expect(sawPopUnderflow).toBe(true);
    expect(sawPeekUnderflow).toBe(true);
  });
});

describe("queue step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...QUEUE_CODE.lines]).toEqual([
      "start with the queue",
      "enqueue(x)",
      "    add x at the back",
      "dequeue()",
      "    if dequeue and the queue is empty then underflow",
      "    remove the front",
      "peek()",
      "    if peek and the queue is empty then underflow",
      "    return the front",
    ]);
  });

  it("points start, each enqueue, a peek, and each dequeue at their lines", () => {
    const steps = queueSteps([
      { op: "enqueue", value: 4 },
      { op: "enqueue", value: 9 },
      { op: "peek" },
      { op: "dequeue" },
      { op: "enqueue", value: 2 },
      { op: "dequeue" },
      { op: "dequeue" },
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "enqueue",
      "enqueue",
      "peek",
      "dequeue",
      "enqueue",
      "dequeue",
      "dequeue",
    ]);
    for (const step of steps) {
      expectLine(QUEUE_CODE, step.line, queueLineText(step));
    }
  });

  it("points an empty dequeue and an empty peek at different underflow lines", () => {
    const steps = queueSteps([{ op: "dequeue" }, { op: "peek" }]);
    expect(steps.map((step) => step.action)).toEqual(["start", "underflow", "underflow"]);
    expect(steps[1]?.operation).toEqual({ op: "dequeue" });
    expect(steps[2]?.operation).toEqual({ op: "peek" });
    for (const step of steps) {
      expectLine(QUEUE_CODE, step.line, queueLineText(step));
    }
    expect(steps[1]?.line).not.toBe(steps[2]?.line);
  });

  it("points an empty queue and a single starting value at the start line", () => {
    for (const input of [[], [7]]) {
      const steps = queueSteps([], input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("start");
      expectLine(QUEUE_CODE, steps[0]?.line ?? -1, QUEUE_TEXT.start);
    }
  });

  it("keeps every action inside the listing", () => {
    const scripts: { initial: readonly number[]; operations: readonly QueueOperation[] }[] = [
      { initial: [], operations: [] },
      { initial: [7], operations: [] },
      { initial: [], operations: [{ op: "dequeue" }, { op: "peek" }] },
      {
        initial: [1, 4],
        operations: [{ op: "dequeue" }, { op: "peek" }, { op: "dequeue" }, { op: "dequeue" }],
      },
      {
        initial: [],
        operations: [
          { op: "enqueue", value: 4 },
          { op: "enqueue", value: 9 },
          { op: "peek" },
          { op: "dequeue" },
          { op: "enqueue", value: 2 },
          { op: "dequeue" },
          { op: "dequeue" },
          { op: "peek" },
        ],
      },
    ];
    let sawDequeue = false;
    let sawPeek = false;
    let sawDequeueUnderflow = false;
    let sawPeekUnderflow = false;
    for (const script of scripts) {
      const steps = queueSteps(script.operations, script.initial);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(QUEUE_CODE, step.line, queueLineText(step));
        if (step.action === "dequeue") sawDequeue = true;
        if (step.action === "peek") sawPeek = true;
        if (step.action === "underflow" && step.operation?.op === "dequeue") {
          sawDequeueUnderflow = true;
        }
        if (step.action === "underflow" && step.operation?.op === "peek") sawPeekUnderflow = true;
      }
    }
    expect(sawDequeue).toBe(true);
    expect(sawPeek).toBe(true);
    expect(sawDequeueUnderflow).toBe(true);
    expect(sawPeekUnderflow).toBe(true);
  });
});

describe("linked list step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...LINKED_LIST_CODE.lines]).toEqual([
      "start with the list",
      "insert-head(x)",
      "    head <- node",
      "insert-tail(x)",
      "    tail.next <- node",
      "search(x)",
      "    if search and x is missing then not found",
      "    return the node",
      "delete(x)",
      "    if delete and x is missing then not found",
      "    unlink the node",
    ]);
  });

  it("points start, each insert, a search, and each delete at their lines", () => {
    const steps = linkedListSteps([
      { op: "insert-head", value: 4 },
      { op: "insert-tail", value: 9 },
      { op: "insert-head", value: 1 },
      { op: "search", value: 9 },
      { op: "delete", value: 1 },
      { op: "delete", value: 9 },
      { op: "delete", value: 4 },
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "insert-head",
      "insert-tail",
      "insert-head",
      "search",
      "delete",
      "delete",
      "delete",
    ]);
    for (const step of steps) {
      expectLine(LINKED_LIST_CODE, step.line, linkedListLineText(step));
    }
  });

  it("points a search miss and a delete miss at different not-found lines", () => {
    const steps = linkedListSteps([
      { op: "search", value: 7 },
      { op: "delete", value: 7 },
    ]);
    expect(steps.map((step) => step.action)).toEqual(["start", "not-found", "not-found"]);
    expect(steps[1]?.operation).toEqual({ op: "search", value: 7 });
    expect(steps[2]?.operation).toEqual({ op: "delete", value: 7 });
    for (const step of steps) {
      expectLine(LINKED_LIST_CODE, step.line, linkedListLineText(step));
    }
    expect(steps[1]?.line).not.toBe(steps[2]?.line);
  });

  it("points an empty list and a single starting value at the start line", () => {
    for (const input of [[], [7]]) {
      const steps = linkedListSteps([], input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("start");
      expectLine(LINKED_LIST_CODE, steps[0]?.line ?? -1, LINKED_LIST_TEXT.start);
    }
  });

  it("keeps every action inside the listing", () => {
    const scripts: { initial: readonly number[]; operations: readonly LinkedListOperation[] }[] = [
      { initial: [], operations: [] },
      { initial: [7], operations: [] },
      {
        initial: [],
        operations: [{ op: "search", value: 3 }, { op: "delete", value: 3 }],
      },
      {
        initial: [1, 4, 9],
        operations: [
          { op: "search", value: 1 },
          { op: "search", value: 4 },
          { op: "delete", value: 9 },
          { op: "search", value: 2 },
          { op: "delete", value: 2 },
        ],
      },
      {
        initial: [],
        operations: [
          { op: "insert-head", value: 4 },
          { op: "insert-tail", value: 9 },
          { op: "insert-head", value: 1 },
          { op: "search", value: 9 },
          { op: "search", value: 7 },
          { op: "delete", value: 1 },
          { op: "delete", value: 9 },
          { op: "delete", value: 4 },
          { op: "delete", value: 4 },
        ],
      },
    ];
    let sawInsertHead = false;
    let sawInsertTail = false;
    let sawSearch = false;
    let sawDelete = false;
    let sawSearchMiss = false;
    let sawDeleteMiss = false;
    for (const script of scripts) {
      const steps = linkedListSteps(script.operations, script.initial);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(LINKED_LIST_CODE, step.line, linkedListLineText(step));
        if (step.action === "insert-head") sawInsertHead = true;
        if (step.action === "insert-tail") sawInsertTail = true;
        if (step.action === "search") sawSearch = true;
        if (step.action === "delete") sawDelete = true;
        if (step.action === "not-found" && step.operation?.op === "search") sawSearchMiss = true;
        if (step.action === "not-found" && step.operation?.op === "delete") sawDeleteMiss = true;
      }
    }
    expect(sawInsertHead).toBe(true);
    expect(sawInsertTail).toBe(true);
    expect(sawSearch).toBe(true);
    expect(sawDelete).toBe(true);
    expect(sawSearchMiss).toBe(true);
    expect(sawDeleteMiss).toBe(true);
  });
});

describe("binary search tree step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...BST_CODE.lines]).toEqual([
      "start with an empty tree",
      "insert(x)",
      "    root <- node",
      "    if insert then compare x with the node",
      "    if insert then go left",
      "    if insert then go right",
      "    insert the node",
      "    the duplicate is not inserted",
      "search(x)",
      "    if search and the tree is empty then not found",
      "    if search then compare x with the node",
      "    if search then go left",
      "    if search then go right",
      "    return the node",
      "    if search and the child is missing then not found",
    ]);
  });

  it("points a root insert, each comparison, each move, a child insert, and a duplicate at their lines", () => {
    const steps = bstSteps([
      { op: "insert", value: 8 },
      { op: "insert", value: 3 },
      { op: "insert", value: 10 },
      { op: "insert", value: 1 },
      { op: "insert", value: 6 },
      { op: "insert", value: 14 },
      { op: "insert", value: 3 },
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "insert",
      "compare",
      "insert",
      "compare",
      "insert",
      "compare",
      "go-left",
      "compare",
      "insert",
      "compare",
      "go-left",
      "compare",
      "insert",
      "compare",
      "go-right",
      "compare",
      "insert",
      "compare",
      "go-left",
      "compare",
      "duplicate",
    ]);
    const root = steps[1];
    const child = steps.find((step) => step.action === "insert" && step.side !== null);
    expect(root?.side).toBeNull();
    expect(child).toBeDefined();
    for (const step of steps) {
      expectLine(BST_CODE, step.line, bstLineText(step));
    }
    expect(root?.line).not.toBe(child?.line);
  });

  it("points a search hit, an empty-tree miss, and a missing-child miss at different lines", () => {
    const empty = bstSteps([{ op: "search", value: 4 }]);
    expect(empty.map((step) => step.action)).toEqual(["start", "not-found"]);
    expect(empty[1]?.nodeId).toBeNull();

    const steps = bstSteps([
      { op: "insert", value: 8 },
      { op: "insert", value: 3 },
      { op: "search", value: 3 },
      { op: "search", value: 9 },
      { op: "search", value: 1 },
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "insert",
      "compare",
      "insert",
      "compare",
      "go-left",
      "compare",
      "found",
      "compare",
      "not-found",
      "compare",
      "go-left",
      "compare",
      "not-found",
    ]);
    const found = steps.find((step) => step.action === "found");
    const fellOff = steps.filter((step) => step.action === "not-found");
    expect(found?.operation).toEqual({ op: "search", value: 3 });
    expect(fellOff.map((step) => step.side)).toEqual(["right", "left"]);
    for (const step of [...empty, ...steps]) {
      expectLine(BST_CODE, step.line, bstLineText(step));
    }
    expect(empty[1]?.line).not.toBe(fellOff[0]?.line);
    expect(empty[1]?.line).not.toBe(fellOff[1]?.line);
    const insertCompare = steps.find((step) => step.action === "compare" && step.operation?.op === "insert");
    const searchCompare = steps.find((step) => step.action === "compare" && step.operation?.op === "search");
    expect(insertCompare?.line).not.toBe(searchCompare?.line);
  });

  it("points an empty operation list at the start line", () => {
    const steps = bstSteps([]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.action).toBe("start");
    expectLine(BST_CODE, steps[0]?.line ?? -1, BST_START);
  });

  it("keeps every action inside the listing", () => {
    const scripts: readonly (readonly BstOperation[])[] = [
      [],
      [{ op: "search", value: 4 }],
      [{ op: "insert", value: 4 }],
      [
        { op: "insert", value: 8 },
        { op: "search", value: 9 },
        { op: "search", value: 2 },
      ],
      [
        { op: "insert", value: 8 },
        { op: "insert", value: 3 },
        { op: "insert", value: 10 },
        { op: "insert", value: 1 },
        { op: "insert", value: 6 },
        { op: "insert", value: 14 },
        { op: "insert", value: 3 },
        { op: "insert", value: 8 },
        { op: "search", value: 6 },
        { op: "search", value: 7 },
        { op: "search", value: 14 },
      ],
    ];
    const seen = new Set<BstAction>();
    let sawRootInsert = false;
    let sawChildInsert = false;
    let sawInsertGoLeft = false;
    let sawInsertGoRight = false;
    let sawSearchGoLeft = false;
    let sawSearchGoRight = false;
    let sawEmptyMiss = false;
    let sawChildMiss = false;
    for (const operations of scripts) {
      const steps = bstSteps(operations);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(BST_CODE, step.line, bstLineText(step));
        seen.add(step.action);
        if (step.action === "insert" && step.side === null) sawRootInsert = true;
        if (step.action === "insert" && step.side !== null) sawChildInsert = true;
        if (step.action === "go-left" && step.operation?.op === "insert") sawInsertGoLeft = true;
        if (step.action === "go-right" && step.operation?.op === "insert") sawInsertGoRight = true;
        if (step.action === "go-left" && step.operation?.op === "search") sawSearchGoLeft = true;
        if (step.action === "go-right" && step.operation?.op === "search") sawSearchGoRight = true;
        if (step.action === "not-found" && step.nodeId === null) sawEmptyMiss = true;
        if (step.action === "not-found" && step.nodeId !== null) sawChildMiss = true;
      }
    }
    expect([...seen].sort()).toEqual(
      ["compare", "duplicate", "found", "go-left", "go-right", "insert", "not-found", "start"].sort(),
    );
    expect(sawRootInsert).toBe(true);
    expect(sawChildInsert).toBe(true);
    expect(sawInsertGoLeft).toBe(true);
    expect(sawInsertGoRight).toBe(true);
    expect(sawSearchGoLeft).toBe(true);
    expect(sawSearchGoRight).toBe(true);
    expect(sawEmptyMiss).toBe(true);
    expect(sawChildMiss).toBe(true);
  });
});

describe("binary min-heap step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...HEAP_CODE.lines]).toEqual([
      "start with the heap",
      "insert(x)",
      "    append x",
      "    while x < parent",
      "        swap x with its parent",
      "extract-min()",
      "    if extract-min and the heap is empty then underflow",
      "    remove the root",
      "    move the last value to the root",
      "    compare the two children",
      "    while parent > smaller child",
      "        swap parent with that child",
      "peek()",
      "    if peek and the heap is empty then underflow",
      "    return the root",
    ]);
  });

  it("points start, each append, each sift-up comparison, and each sift-up swap at their lines", () => {
    const steps = heapSteps([
      { op: "insert", value: 5 },
      { op: "insert", value: 3 },
      { op: "insert", value: 4 },
      { op: "insert", value: 1 },
    ]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "insert",
      "insert",
      "compare",
      "swap",
      "insert",
      "compare",
      "insert",
      "compare",
      "swap",
      "compare",
      "swap",
    ]);
    const stayed = steps.find((step) => step.action === "compare" && step.relation === "greater");
    const moved = steps.find((step) => step.action === "compare" && step.relation === "less");
    expect(stayed?.against).toBe("parent");
    expect(moved?.against).toBe("parent");
    expect(stayed?.line).toBe(moved?.line);
    for (const step of steps) {
      expectLine(HEAP_CODE, step.line, heapLineText(step));
    }
  });

  it("points a root removal, the move to the root, and each sift-down comparison and swap at their lines", () => {
    const steps = heapSteps([{ op: "extract-min" }, { op: "extract-min" }], [1, 3, 4, 5]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "extract-min",
      "last-to-root",
      "compare",
      "compare",
      "swap",
      "extract-min",
      "last-to-root",
      "compare",
    ]);
    const children = steps[3];
    const smaller = steps[4];
    const down = steps[5];
    const onlyChild = steps[8];
    expect(children?.against).toBe("children");
    expect(smaller?.against).toBe("child");
    expect(smaller?.relation).toBe("greater");
    expect(down?.against).toBe("child");
    expect(onlyChild?.against).toBe("child");
    expect(onlyChild?.relation).toBe("less");
    expect(smaller?.line).toBe(onlyChild?.line);
    expect(children?.line).not.toBe(smaller?.line);
    expect(smaller?.line).not.toBe(down?.line);
    for (const step of steps) {
      expectLine(HEAP_CODE, step.line, heapLineText(step));
    }
  });

  it("points an empty extract-min and an empty peek at different underflow lines", () => {
    const steps = heapSteps([{ op: "extract-min" }, { op: "peek" }]);
    expect(steps.map((step) => step.action)).toEqual(["start", "underflow", "underflow"]);
    expect(steps[1]?.operation).toEqual({ op: "extract-min" });
    expect(steps[2]?.operation).toEqual({ op: "peek" });
    for (const step of steps) {
      expectLine(HEAP_CODE, step.line, heapLineText(step));
    }
    expect(steps[1]?.line).not.toBe(steps[2]?.line);
  });

  it("points an empty heap and a single starting value at the start line", () => {
    for (const input of [[], [7]]) {
      const steps = heapSteps([], input);
      expect(steps).toHaveLength(1);
      expect(steps[0]?.action).toBe("start");
      expectLine(HEAP_CODE, steps[0]?.line ?? -1, HEAP_TEXT.start);
    }
  });

  it("points extracting the only value at the remove line, and a last value with no children at the move line", () => {
    const only = heapSteps([{ op: "extract-min" }], [7]);
    expect(only.map((step) => step.action)).toEqual(["start", "extract-min"]);
    const pair = heapSteps([{ op: "extract-min" }], [1, 2]);
    expect(pair.map((step) => step.action)).toEqual(["start", "extract-min", "last-to-root"]);
    for (const step of [...only, ...pair]) {
      expectLine(HEAP_CODE, step.line, heapLineText(step));
    }
    expect(only.some((step) => step.action === "last-to-root")).toBe(false);
    expect(pair.some((step) => step.action === "compare")).toBe(false);
  });

  it("keeps every action inside the listing", () => {
    const scripts: { initial: readonly number[]; operations: readonly HeapOperation[] }[] = [
      { initial: [], operations: [] },
      { initial: [7], operations: [] },
      { initial: [], operations: [{ op: "extract-min" }, { op: "peek" }] },
      { initial: [7], operations: [{ op: "extract-min" }, { op: "peek" }] },
      { initial: [1, 2], operations: [{ op: "extract-min" }] },
      { initial: [2, 2], operations: [{ op: "insert", value: 2 }] },
      { initial: [1, 4, 4, 5], operations: [{ op: "extract-min" }] },
      { initial: [0, 5, 4, 7, 8, 9, 4], operations: [{ op: "extract-min" }] },
      { initial: [1, 5, 3, 8, 9, 6, 7, 10], operations: [{ op: "extract-min" }] },
      {
        initial: [],
        operations: [
          { op: "insert", value: 5 },
          { op: "insert", value: 3 },
          { op: "insert", value: 8 },
          { op: "insert", value: 1 },
          { op: "peek" },
          { op: "extract-min" },
          { op: "extract-min" },
          { op: "peek" },
        ],
      },
    ];
    const seen = new Set<HeapAction>();
    let sawSiftUpCompare = false;
    let sawSiftUpStay = false;
    let sawSiftUpSwap = false;
    let sawChildrenCompare = false;
    let sawEqualChildren = false;
    let sawSiftDownCompare = false;
    let sawSiftDownStay = false;
    let sawEqualChild = false;
    let sawSiftDownSwap = false;
    let sawExtractUnderflow = false;
    let sawPeekUnderflow = false;
    let siftUpLine: number | null = null;
    let childrenLine: number | null = null;
    let siftDownLine: number | null = null;
    let siftUpSwapLine: number | null = null;
    let siftDownSwapLine: number | null = null;
    for (const script of scripts) {
      const steps = heapSteps(script.operations, script.initial);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(HEAP_CODE, step.line, heapLineText(step));
        seen.add(step.action);
        if (step.action === "compare" && step.against === "parent") {
          sawSiftUpCompare = true;
          siftUpLine = step.line;
          if (step.relation !== "less") sawSiftUpStay = true;
        }
        if (step.action === "swap" && step.against === "parent") {
          sawSiftUpSwap = true;
          siftUpSwapLine = step.line;
        }
        if (step.action === "compare" && step.against === "children") {
          sawChildrenCompare = true;
          childrenLine = step.line;
          if (step.relation === "equal") sawEqualChildren = true;
        }
        if (step.action === "compare" && step.against === "child") {
          sawSiftDownCompare = true;
          siftDownLine = step.line;
          if (step.relation !== "greater") sawSiftDownStay = true;
          if (step.relation === "equal") sawEqualChild = true;
        }
        if (step.action === "swap" && step.against === "child") {
          sawSiftDownSwap = true;
          siftDownSwapLine = step.line;
        }
        if (step.action === "underflow" && step.operation?.op === "extract-min") {
          sawExtractUnderflow = true;
        }
        if (step.action === "underflow" && step.operation?.op === "peek") sawPeekUnderflow = true;
      }
    }
    expect([...seen].sort()).toEqual(
      [
        "compare",
        "extract-min",
        "insert",
        "last-to-root",
        "peek",
        "start",
        "swap",
        "underflow",
      ].sort(),
    );
    expect(sawSiftUpCompare).toBe(true);
    expect(sawSiftUpStay).toBe(true);
    expect(sawSiftUpSwap).toBe(true);
    expect(sawChildrenCompare).toBe(true);
    expect(sawEqualChildren).toBe(true);
    expect(sawSiftDownCompare).toBe(true);
    expect(sawSiftDownStay).toBe(true);
    expect(sawEqualChild).toBe(true);
    expect(sawSiftDownSwap).toBe(true);
    expect(sawExtractUnderflow).toBe(true);
    expect(sawPeekUnderflow).toBe(true);
    expect(siftUpLine).not.toBeNull();
    expect(childrenLine).not.toBeNull();
    expect(siftDownLine).not.toBeNull();
    expect(siftUpSwapLine).not.toBeNull();
    expect(siftDownSwapLine).not.toBeNull();
    expect(new Set([siftUpLine, childrenLine, siftDownLine]).size).toBe(3);
    expect(siftUpSwapLine).not.toBe(siftDownSwapLine);
  });
});

describe("grid breadth-first search step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...GRID_BFS_CODE.lines]).toEqual([
      "breadth-first search(start, goal)",
      "    enqueue the start",
      "    while the queue is not empty",
      "        dequeue the front",
      "        if the cell is the goal then return the shortest path",
      "        for each open neighbor not yet seen",
      "            enqueue that neighbor",
      "    there is no path",
    ]);
  });

  it("points the opening enqueue, each visit, and each neighbor enqueue at their lines", () => {
    const steps = gridBfsSteps(gridCells(["...", "..."]), gridAt(0, 0), gridAt(0, 2));
    expect(steps.map((step) => step.action)).toEqual([
      "enqueue",
      "visit",
      "enqueue",
      "enqueue",
      "visit",
      "enqueue",
      "enqueue",
      "visit",
      "found",
    ]);
    const opening = steps[0];
    const neighbor = steps.find((step) => step.action === "enqueue" && step.visited.length > 0);
    expect(opening?.visited).toEqual([]);
    expect(opening?.line).not.toBe(neighbor?.line);
    const visits = steps.filter((step) => step.action === "visit");
    expect(visits.length).toBeGreaterThan(1);
    expect(new Set(visits.map((step) => step.line)).size).toBe(1);
    const neighbors = steps.filter((step) => step.action === "enqueue" && step.visited.length > 0);
    expect(neighbors.length).toBeGreaterThan(1);
    expect(new Set(neighbors.map((step) => step.line)).size).toBe(1);
    for (const step of steps) {
      expectLine(GRID_BFS_CODE, step.line, gridBfsLineText(step));
    }
  });

  it("points dequeuing the goal at the found line, including when the start is the goal", () => {
    const across = gridBfsSteps(gridCells([".."]), gridAt(0, 0), gridAt(0, 1));
    expect(across.map((step) => step.action)).toEqual(["enqueue", "visit", "enqueue", "found"]);
    const same = gridBfsSteps([["open"]], gridAt(0, 0), gridAt(0, 0));
    expect(same.map((step) => step.action)).toEqual(["enqueue", "found"]);
    expect(same.some((step) => step.action === "visit")).toBe(false);
    for (const step of [...across, ...same]) {
      expectLine(GRID_BFS_CODE, step.line, gridBfsLineText(step));
    }
    const acrossFound = across.at(-1);
    const sameFound = same.at(-1);
    expect(acrossFound?.action).toBe("found");
    expect(sameFound?.action).toBe("found");
    expect(acrossFound?.line).toBe(sameFound?.line);
    expect(across.find((step) => step.action === "visit")?.line).not.toBe(acrossFound?.line);
    expect(same[0]?.line).not.toBe(sameFound?.line);
  });

  it("points an empty frontier at the no-path line", () => {
    const blocked = gridBfsSteps(gridCells([".#", "#."]), gridAt(0, 0), gridAt(1, 1));
    const region = gridBfsSteps(gridCells(["..#", "###", "..."]), gridAt(0, 0), gridAt(2, 2));
    expect(blocked.map((step) => step.action)).toEqual(["enqueue", "visit", "no-path"]);
    expect(region.map((step) => step.action)).toEqual(["enqueue", "visit", "enqueue", "visit", "no-path"]);
    for (const step of [...blocked, ...region]) {
      expectLine(GRID_BFS_CODE, step.line, gridBfsLineText(step));
    }
    expect(blocked.at(-1)?.line).toBe(region.at(-1)?.line);
    expect(blocked.find((step) => step.action === "visit")?.line).not.toBe(blocked.at(-1)?.line);
    expect(region.find((step) => step.action === "enqueue" && step.visited.length > 0)?.line).not.toBe(
      region.at(-1)?.line,
    );
  });

  it("keeps every action inside the listing", () => {
    const scripts: { grid: readonly (readonly GridCell[])[]; start: GridPoint; goal: GridPoint }[] = [
      { grid: [["open"]], start: gridAt(0, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".#", "#."]), start: gridAt(0, 0), goal: gridAt(1, 1) },
      { grid: gridCells(["..#", "###", "..."]), start: gridAt(0, 0), goal: gridAt(2, 2) },
      { grid: gridCells(["...", "..."]), start: gridAt(0, 0), goal: gridAt(0, 2) },
      { grid: gridCells(["##.", ".#.", "..."]), start: gridAt(1, 0), goal: gridAt(0, 2) },
      { grid: gridCells([".", "."]), start: gridAt(1, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".."]), start: gridAt(0, 1), goal: gridAt(0, 0) },
      { grid: gridCells(["...", "...", "..."]), start: gridAt(1, 1), goal: gridAt(1, 1) },
    ];
    const seen = new Set<GridBfsAction>();
    let sawStartEnqueue = false;
    let sawNeighborEnqueue = false;
    let sawVisit = false;
    let sawFound = false;
    let sawNoPath = false;
    let startLine: number | null = null;
    let neighborLine: number | null = null;
    let visitLine: number | null = null;
    let foundLine: number | null = null;
    let noPathLine: number | null = null;
    for (const script of scripts) {
      const steps = gridBfsSteps(script.grid, script.start, script.goal);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(GRID_BFS_CODE, step.line, gridBfsLineText(step));
        seen.add(step.action);
        if (step.action === "enqueue" && step.visited.length === 0) {
          sawStartEnqueue = true;
          startLine = step.line;
        }
        if (step.action === "enqueue" && step.visited.length > 0) {
          sawNeighborEnqueue = true;
          neighborLine = step.line;
        }
        if (step.action === "visit") {
          sawVisit = true;
          visitLine = step.line;
        }
        if (step.action === "found") {
          sawFound = true;
          foundLine = step.line;
        }
        if (step.action === "no-path") {
          sawNoPath = true;
          noPathLine = step.line;
        }
      }
    }
    expect([...seen].sort()).toEqual(["enqueue", "found", "no-path", "visit"]);
    expect(sawStartEnqueue).toBe(true);
    expect(sawNeighborEnqueue).toBe(true);
    expect(sawVisit).toBe(true);
    expect(sawFound).toBe(true);
    expect(sawNoPath).toBe(true);
    expect(startLine).not.toBeNull();
    expect(neighborLine).not.toBeNull();
    expect(visitLine).not.toBeNull();
    expect(foundLine).not.toBeNull();
    expect(noPathLine).not.toBeNull();
    expect(new Set([startLine, neighborLine, visitLine, foundLine, noPathLine]).size).toBe(5);
  });
});

describe("grid depth-first search step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...GRID_DFS_CODE.lines]).toEqual([
      "depth-first search(start, goal)",
      "    push the start",
      "    while the stack is not empty",
      "        pop the top",
      "        if the cell is the goal then return the path",
      "        if the cell is not a child of the cell just visited then backtrack",
      "        for each open neighbor not yet seen",
      "            push that neighbor",
      "    there is no path",
    ]);
  });

  it("points the opening push, each visit, and each neighbor push at their lines", () => {
    const steps = gridDfsSteps(gridCells(["..", ".."]), gridAt(0, 0), gridAt(1, 1));
    expect(steps.map((step) => step.action)).toEqual([
      "push",
      "visit",
      "push",
      "push",
      "visit",
      "push",
      "found",
    ]);
    const opening = steps[0];
    const neighbor = steps.find((step) => step.action === "push" && step.visited.length > 0);
    expect(opening?.visited).toEqual([]);
    expect(opening?.line).not.toBe(neighbor?.line);
    const visits = steps.filter((step) => step.action === "visit");
    expect(visits.length).toBeGreaterThan(1);
    expect(new Set(visits.map((step) => step.line)).size).toBe(1);
    const neighbors = steps.filter((step) => step.action === "push" && step.visited.length > 0);
    expect(neighbors.length).toBeGreaterThan(1);
    expect(new Set(neighbors.map((step) => step.line)).size).toBe(1);
    expect(visits[0]?.line).not.toBe(neighbors[0]?.line);
    for (const step of steps) {
      expectLine(GRID_DFS_CODE, step.line, gridDfsLineText(step));
    }
  });

  it("points a pop that leaves a dead end at the backtrack line", () => {
    const steps = gridDfsSteps(gridCells([".#.", "...", "..."]), gridAt(1, 0), gridAt(2, 2));
    const backtracks = steps.filter((step) => step.action === "backtrack");
    const visits = steps.filter((step) => step.action === "visit");
    const neighbors = steps.filter((step) => step.action === "push" && step.visited.length > 0);
    expect(backtracks.length).toBeGreaterThan(0);
    expect(visits.length).toBeGreaterThan(0);
    expect(neighbors.length).toBeGreaterThan(0);
    expect(new Set(backtracks.map((step) => step.line)).size).toBe(1);
    expect(backtracks[0]?.line).not.toBe(visits[0]?.line);
    expect(backtracks[0]?.line).not.toBe(neighbors[0]?.line);
    expect(steps[0]?.line).not.toBe(backtracks[0]?.line);
    for (const step of steps) {
      expectLine(GRID_DFS_CODE, step.line, gridDfsLineText(step));
    }
  });

  it("points popping the goal at the found line, including when the start is the goal and when the goal is reached by backtracking", () => {
    const across = gridDfsSteps(gridCells([".."]), gridAt(0, 0), gridAt(0, 1));
    expect(across.map((step) => step.action)).toEqual(["push", "visit", "push", "found"]);
    const same = gridDfsSteps([["open"]], gridAt(0, 0), gridAt(0, 0));
    expect(same.map((step) => step.action)).toEqual(["push", "found"]);
    expect(same.some((step) => step.action === "visit")).toBe(false);
    const returned = gridDfsSteps(gridCells([".#.", "...", "..."]), gridAt(1, 0), gridAt(2, 2));
    for (const step of [...across, ...same, ...returned]) {
      expectLine(GRID_DFS_CODE, step.line, gridDfsLineText(step));
    }
    const acrossFound = across.at(-1);
    const sameFound = same.at(-1);
    const returnedFound = returned.at(-1);
    expect(acrossFound?.action).toBe("found");
    expect(sameFound?.action).toBe("found");
    expect(returnedFound?.action).toBe("found");
    expect(acrossFound?.message.startsWith("Pop")).toBe(true);
    expect(sameFound?.message.startsWith("Pop")).toBe(true);
    expect(returnedFound?.message.startsWith("Backtrack to")).toBe(true);
    expect(acrossFound?.line).toBe(sameFound?.line);
    expect(acrossFound?.line).toBe(returnedFound?.line);
    expect(across.find((step) => step.action === "visit")?.line).not.toBe(acrossFound?.line);
    expect(returned.find((step) => step.action === "backtrack")?.line).not.toBe(returnedFound?.line);
    expect(same[0]?.line).not.toBe(sameFound?.line);
  });

  it("points an empty stack at the no-path line", () => {
    const blocked = gridDfsSteps(gridCells([".#", "#."]), gridAt(0, 0), gridAt(1, 1));
    const region = gridDfsSteps(gridCells(["..#", "..#", "##."]), gridAt(1, 0), gridAt(2, 2));
    expect(blocked.map((step) => step.action)).toEqual(["push", "visit", "no-path"]);
    expect(region.map((step) => step.action)).toEqual([
      "push",
      "visit",
      "push",
      "push",
      "visit",
      "push",
      "visit",
      "backtrack",
      "no-path",
    ]);
    for (const step of [...blocked, ...region]) {
      expectLine(GRID_DFS_CODE, step.line, gridDfsLineText(step));
    }
    expect(blocked.at(-1)?.line).toBe(region.at(-1)?.line);
    expect(blocked.find((step) => step.action === "visit")?.line).not.toBe(blocked.at(-1)?.line);
    expect(region.find((step) => step.action === "push" && step.visited.length > 0)?.line).not.toBe(
      region.at(-1)?.line,
    );
    expect(region.find((step) => step.action === "backtrack")?.line).not.toBe(region.at(-1)?.line);
  });

  it("keeps every action inside the listing", () => {
    const scripts: { grid: readonly (readonly GridCell[])[]; start: GridPoint; goal: GridPoint }[] = [
      { grid: [["open"]], start: gridAt(0, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".#", "#."]), start: gridAt(0, 0), goal: gridAt(1, 1) },
      { grid: gridCells(["..#", "..#", "##."]), start: gridAt(1, 0), goal: gridAt(2, 2) },
      { grid: gridCells(["...", "..."]), start: gridAt(0, 0), goal: gridAt(0, 2) },
      { grid: gridCells([".#.", "...", "..."]), start: gridAt(1, 0), goal: gridAt(2, 2) },
      { grid: gridCells([".", "."]), start: gridAt(1, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".."]), start: gridAt(0, 1), goal: gridAt(0, 0) },
      { grid: gridCells(["...", "...", "..."]), start: gridAt(1, 1), goal: gridAt(1, 1) },
    ];
    const seen = new Set<GridDfsAction>();
    let sawStartPush = false;
    let sawNeighborPush = false;
    let sawVisit = false;
    let sawBacktrack = false;
    let sawFound = false;
    let sawNoPath = false;
    let startLine: number | null = null;
    let neighborLine: number | null = null;
    let visitLine: number | null = null;
    let backtrackLine: number | null = null;
    let foundLine: number | null = null;
    let noPathLine: number | null = null;
    for (const script of scripts) {
      const steps = gridDfsSteps(script.grid, script.start, script.goal);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(GRID_DFS_CODE, step.line, gridDfsLineText(step));
        seen.add(step.action);
        if (step.action === "push" && step.visited.length === 0) {
          sawStartPush = true;
          startLine = step.line;
        }
        if (step.action === "push" && step.visited.length > 0) {
          sawNeighborPush = true;
          neighborLine = step.line;
        }
        if (step.action === "visit") {
          sawVisit = true;
          visitLine = step.line;
        }
        if (step.action === "backtrack") {
          sawBacktrack = true;
          backtrackLine = step.line;
        }
        if (step.action === "found") {
          sawFound = true;
          foundLine = step.line;
        }
        if (step.action === "no-path") {
          sawNoPath = true;
          noPathLine = step.line;
        }
      }
    }
    expect([...seen].sort()).toEqual(["backtrack", "found", "no-path", "push", "visit"]);
    expect(sawStartPush).toBe(true);
    expect(sawNeighborPush).toBe(true);
    expect(sawVisit).toBe(true);
    expect(sawBacktrack).toBe(true);
    expect(sawFound).toBe(true);
    expect(sawNoPath).toBe(true);
    expect(startLine).not.toBeNull();
    expect(neighborLine).not.toBeNull();
    expect(visitLine).not.toBeNull();
    expect(backtrackLine).not.toBeNull();
    expect(foundLine).not.toBeNull();
    expect(noPathLine).not.toBeNull();
    expect(new Set([startLine, neighborLine, visitLine, backtrackLine, foundLine, noPathLine]).size).toBe(6);
  });
});

describe("grid Dijkstra step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...GRID_DIJKSTRA_CODE.lines]).toEqual([
      "Dijkstra(start, goal)",
      "    insert the start at distance 0",
      "    while the frontier is not empty",
      "        settle the closest cell",
      "        if the cell is the goal then return the lowest-cost path",
      "        for each open neighbor",
      "            if the path through this cell is cheaper",
      "                relax that neighbor",
      "    there is no path",
    ]);
  });

  it("points the opening insert, each settlement, and each relaxation at their lines", () => {
    const steps = gridDijkstraSteps(gridCells(["..."]), gridAt(0, 0), gridAt(0, 2));
    expect(steps.map((step) => step.action)).toEqual([
      "insert",
      "settle",
      "relax",
      "settle",
      "relax",
      "found",
    ]);
    const opening = steps[0];
    const settled = steps.filter((step) => step.action === "settle");
    const relaxed = steps.filter((step) => step.action === "relax");
    expect(opening?.action).toBe("insert");
    expect(settled.length).toBeGreaterThan(1);
    expect(relaxed.length).toBeGreaterThan(1);
    expect(new Set(settled.map((step) => step.line)).size).toBe(1);
    expect(new Set(relaxed.map((step) => step.line)).size).toBe(1);
    expect(opening?.line).not.toBe(settled[0]?.line);
    expect(settled[0]?.line).not.toBe(relaxed[0]?.line);
    expect(opening?.line).not.toBe(relaxed[0]?.line);
    for (const step of steps) {
      expectLine(GRID_DIJKSTRA_CODE, step.line, gridDijkstraLineText(step));
    }
  });

  it("points settling the goal at the found line, including when the start is the goal", () => {
    const across = gridDijkstraSteps(gridCells([".."]), gridAt(0, 0), gridAt(0, 1));
    expect(across.map((step) => step.action)).toEqual(["insert", "settle", "relax", "found"]);
    const same = gridDijkstraSteps([["open"]], gridAt(0, 0), gridAt(0, 0));
    expect(same.map((step) => step.action)).toEqual(["insert", "found"]);
    expect(same.some((step) => step.action === "settle")).toBe(false);
    const weighted = gridDijkstraSteps(
      gridCells(["...", "..."]),
      gridAt(0, 0),
      gridAt(0, 2),
      [
        [1, 9, 1],
        [1, 1, 1],
      ],
    );
    for (const step of [...across, ...same, ...weighted]) {
      expectLine(GRID_DIJKSTRA_CODE, step.line, gridDijkstraLineText(step));
    }
    const acrossFound = across.at(-1);
    const sameFound = same.at(-1);
    const weightedFound = weighted.at(-1);
    expect(acrossFound?.action).toBe("found");
    expect(sameFound?.action).toBe("found");
    expect(weightedFound?.action).toBe("found");
    expect(acrossFound?.line).toBe(sameFound?.line);
    expect(acrossFound?.line).toBe(weightedFound?.line);
    expect(across.find((step) => step.action === "settle")?.line).not.toBe(acrossFound?.line);
    expect(weighted.find((step) => step.action === "relax")?.line).not.toBe(weightedFound?.line);
    expect(same[0]?.line).not.toBe(sameFound?.line);
  });

  it("points an empty frontier at the no-path line", () => {
    const blocked = gridDijkstraSteps(gridCells([".#", "#."]), gridAt(0, 0), gridAt(1, 1));
    const region = gridDijkstraSteps(gridCells(["..#", "###", "..."]), gridAt(0, 0), gridAt(2, 2));
    expect(blocked.map((step) => step.action)).toEqual(["insert", "settle", "no-path"]);
    expect(region.map((step) => step.action)).toEqual(["insert", "settle", "relax", "settle", "no-path"]);
    for (const step of [...blocked, ...region]) {
      expectLine(GRID_DIJKSTRA_CODE, step.line, gridDijkstraLineText(step));
    }
    expect(blocked.at(-1)?.line).toBe(region.at(-1)?.line);
    expect(blocked.find((step) => step.action === "settle")?.line).not.toBe(blocked.at(-1)?.line);
    expect(region.find((step) => step.action === "relax")?.line).not.toBe(region.at(-1)?.line);
  });

  it("keeps every action inside the listing", () => {
    const scripts: {
      grid: readonly (readonly GridCell[])[];
      start: GridPoint;
      goal: GridPoint;
      weights?: readonly (readonly number[])[];
    }[] = [
      { grid: [["open"]], start: gridAt(0, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".#", "#."]), start: gridAt(0, 0), goal: gridAt(1, 1) },
      { grid: gridCells(["..#", "###", "..."]), start: gridAt(0, 0), goal: gridAt(2, 2) },
      { grid: gridCells(["...", "..."]), start: gridAt(0, 0), goal: gridAt(0, 2) },
      {
        grid: gridCells(["...", "..."]),
        start: gridAt(0, 0),
        goal: gridAt(0, 2),
        weights: [
          [1, 9, 1],
          [1, 1, 1],
        ],
      },
      { grid: gridCells([".", "."]), start: gridAt(1, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".."]), start: gridAt(0, 1), goal: gridAt(0, 0) },
      { grid: gridCells(["...", "...", "..."]), start: gridAt(1, 1), goal: gridAt(1, 1) },
    ];
    const seen = new Set<GridDijkstraAction>();
    let sawInsert = false;
    let sawSettle = false;
    let sawRelax = false;
    let sawFound = false;
    let sawNoPath = false;
    let insertLine: number | null = null;
    let settleLine: number | null = null;
    let relaxLine: number | null = null;
    let foundLine: number | null = null;
    let noPathLine: number | null = null;
    for (const script of scripts) {
      const steps = gridDijkstraSteps(script.grid, script.start, script.goal, script.weights);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(GRID_DIJKSTRA_CODE, step.line, gridDijkstraLineText(step));
        seen.add(step.action);
        if (step.action === "insert") {
          sawInsert = true;
          insertLine = step.line;
        }
        if (step.action === "settle") {
          sawSettle = true;
          settleLine = step.line;
        }
        if (step.action === "relax") {
          sawRelax = true;
          relaxLine = step.line;
        }
        if (step.action === "found") {
          sawFound = true;
          foundLine = step.line;
        }
        if (step.action === "no-path") {
          sawNoPath = true;
          noPathLine = step.line;
        }
      }
    }
    expect([...seen].sort()).toEqual(["found", "insert", "no-path", "relax", "settle"]);
    expect(sawInsert).toBe(true);
    expect(sawSettle).toBe(true);
    expect(sawRelax).toBe(true);
    expect(sawFound).toBe(true);
    expect(sawNoPath).toBe(true);
    expect(insertLine).not.toBeNull();
    expect(settleLine).not.toBeNull();
    expect(relaxLine).not.toBeNull();
    expect(foundLine).not.toBeNull();
    expect(noPathLine).not.toBeNull();
    expect(new Set([insertLine, settleLine, relaxLine, foundLine, noPathLine]).size).toBe(5);
  });
});

describe("grid A* step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...GRID_ASTAR_CODE.lines]).toEqual([
      "A*(start, goal)",
      "    insert the start with g 0",
      "    while the frontier is not empty",
      "        settle the cell with the lowest f",
      "        if the cell is the goal then return the lowest-cost path",
      "        for each open neighbor",
      "            if the path through this cell is cheaper",
      "                relax that neighbor",
      "    there is no path",
    ]);
  });

  it("points the opening insert, each settlement, and each relaxation at their lines", () => {
    const steps = gridAstarSteps(gridCells(["..."]), gridAt(0, 0), gridAt(0, 2));
    expect(steps.map((step) => step.action)).toEqual([
      "insert",
      "settle",
      "relax",
      "settle",
      "relax",
      "found",
    ]);
    const opening = steps[0];
    const settled = steps.filter((step) => step.action === "settle");
    const relaxed = steps.filter((step) => step.action === "relax");
    expect(opening?.action).toBe("insert");
    expect(settled.length).toBeGreaterThan(1);
    expect(relaxed.length).toBeGreaterThan(1);
    expect(new Set(settled.map((step) => step.line)).size).toBe(1);
    expect(new Set(relaxed.map((step) => step.line)).size).toBe(1);
    expect(opening?.line).not.toBe(settled[0]?.line);
    expect(settled[0]?.line).not.toBe(relaxed[0]?.line);
    expect(opening?.line).not.toBe(relaxed[0]?.line);
    for (const step of steps) {
      expectLine(GRID_ASTAR_CODE, step.line, gridAstarLineText(step));
    }
  });

  it("points settling the goal at the found line, including when the start is the goal", () => {
    const across = gridAstarSteps(gridCells([".."]), gridAt(0, 0), gridAt(0, 1));
    expect(across.map((step) => step.action)).toEqual(["insert", "settle", "relax", "found"]);
    const same = gridAstarSteps([["open"]], gridAt(0, 0), gridAt(0, 0));
    expect(same.map((step) => step.action)).toEqual(["insert", "found"]);
    expect(same.some((step) => step.action === "settle")).toBe(false);
    const weighted = gridAstarSteps(
      gridCells(["...", "..."]),
      gridAt(0, 0),
      gridAt(0, 2),
      [
        [1, 9, 1],
        [1, 1, 1],
      ],
    );
    for (const step of [...across, ...same, ...weighted]) {
      expectLine(GRID_ASTAR_CODE, step.line, gridAstarLineText(step));
    }
    const acrossFound = across.at(-1);
    const sameFound = same.at(-1);
    const weightedFound = weighted.at(-1);
    expect(acrossFound?.action).toBe("found");
    expect(sameFound?.action).toBe("found");
    expect(weightedFound?.action).toBe("found");
    expect(acrossFound?.line).toBe(sameFound?.line);
    expect(acrossFound?.line).toBe(weightedFound?.line);
    expect(across.find((step) => step.action === "settle")?.line).not.toBe(acrossFound?.line);
    expect(weighted.find((step) => step.action === "relax")?.line).not.toBe(weightedFound?.line);
    expect(same[0]?.line).not.toBe(sameFound?.line);
  });

  it("points an empty frontier at the no-path line", () => {
    const blocked = gridAstarSteps(gridCells([".#", "#."]), gridAt(0, 0), gridAt(1, 1));
    const region = gridAstarSteps(gridCells(["..#", "###", "..."]), gridAt(0, 0), gridAt(2, 2));
    expect(blocked.map((step) => step.action)).toEqual(["insert", "settle", "no-path"]);
    expect(region.map((step) => step.action)).toEqual(["insert", "settle", "relax", "settle", "no-path"]);
    for (const step of [...blocked, ...region]) {
      expectLine(GRID_ASTAR_CODE, step.line, gridAstarLineText(step));
    }
    expect(blocked.at(-1)?.line).toBe(region.at(-1)?.line);
    expect(blocked.find((step) => step.action === "settle")?.line).not.toBe(blocked.at(-1)?.line);
    expect(region.find((step) => step.action === "relax")?.line).not.toBe(region.at(-1)?.line);
  });

  it("keeps every action inside the listing", () => {
    const scripts: {
      grid: readonly (readonly GridCell[])[];
      start: GridPoint;
      goal: GridPoint;
      weights?: readonly (readonly number[])[];
    }[] = [
      { grid: [["open"]], start: gridAt(0, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".#", "#."]), start: gridAt(0, 0), goal: gridAt(1, 1) },
      { grid: gridCells(["..#", "###", "..."]), start: gridAt(0, 0), goal: gridAt(2, 2) },
      { grid: gridCells(["...", "..."]), start: gridAt(0, 0), goal: gridAt(0, 2) },
      {
        grid: gridCells(["...", "..."]),
        start: gridAt(0, 0),
        goal: gridAt(0, 2),
        weights: [
          [1, 9, 1],
          [1, 1, 1],
        ],
      },
      { grid: gridCells([".", "."]), start: gridAt(1, 0), goal: gridAt(0, 0) },
      { grid: gridCells([".."]), start: gridAt(0, 1), goal: gridAt(0, 0) },
      { grid: gridCells(["...", "...", "..."]), start: gridAt(1, 1), goal: gridAt(1, 1) },
    ];
    const seen = new Set<GridAstarAction>();
    let sawInsert = false;
    let sawSettle = false;
    let sawRelax = false;
    let sawFound = false;
    let sawNoPath = false;
    let insertLine: number | null = null;
    let settleLine: number | null = null;
    let relaxLine: number | null = null;
    let foundLine: number | null = null;
    let noPathLine: number | null = null;
    for (const script of scripts) {
      const steps = gridAstarSteps(script.grid, script.start, script.goal, script.weights);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(GRID_ASTAR_CODE, step.line, gridAstarLineText(step));
        seen.add(step.action);
        if (step.action === "insert") {
          sawInsert = true;
          insertLine = step.line;
        }
        if (step.action === "settle") {
          sawSettle = true;
          settleLine = step.line;
        }
        if (step.action === "relax") {
          sawRelax = true;
          relaxLine = step.line;
        }
        if (step.action === "found") {
          sawFound = true;
          foundLine = step.line;
        }
        if (step.action === "no-path") {
          sawNoPath = true;
          noPathLine = step.line;
        }
      }
    }
    expect([...seen].sort()).toEqual(["found", "insert", "no-path", "relax", "settle"]);
    expect(sawInsert).toBe(true);
    expect(sawSettle).toBe(true);
    expect(sawRelax).toBe(true);
    expect(sawFound).toBe(true);
    expect(sawNoPath).toBe(true);
    expect(insertLine).not.toBeNull();
    expect(settleLine).not.toBeNull();
    expect(relaxLine).not.toBeNull();
    expect(foundLine).not.toBeNull();
    expect(noPathLine).not.toBeNull();
    expect(new Set([insertLine, settleLine, relaxLine, foundLine, noPathLine]).size).toBe(5);
  });
});

describe("topological sort step lines", () => {
  it("lists the pseudocode the panel shows", () => {
    expect([...TOPOLOGICAL_SORT_CODE.lines]).toEqual([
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
    ]);
  });

  it("points the in-degree count, the ready queue, each dequeue, each decrement, and each enqueue at their lines", () => {
    const steps = topologicalSortSteps(["A", "B", "C"], [topoEdge("A", "B"), topoEdge("B", "C")]);
    expect(steps.map((step) => step.action)).toEqual([
      "degrees",
      "ready",
      "dequeue",
      "decrement",
      "enqueue",
      "dequeue",
      "decrement",
      "enqueue",
      "dequeue",
      "done",
    ]);
    const dequeued = steps.filter((step) => step.action === "dequeue");
    const decremented = steps.filter((step) => step.action === "decrement");
    const enqueued = steps.filter((step) => step.action === "enqueue");
    expect(dequeued.length).toBeGreaterThan(1);
    expect(decremented.length).toBeGreaterThan(1);
    expect(enqueued.length).toBeGreaterThan(1);
    expect(new Set(dequeued.map((step) => step.line)).size).toBe(1);
    expect(new Set(decremented.map((step) => step.line)).size).toBe(1);
    expect(new Set(enqueued.map((step) => step.line)).size).toBe(1);
    expect(steps[0]?.line).not.toBe(steps[1]?.line);
    expect(dequeued[0]?.line).not.toBe(decremented[0]?.line);
    expect(decremented[0]?.line).not.toBe(enqueued[0]?.line);
    for (const step of steps) {
      expectLine(TOPOLOGICAL_SORT_CODE, step.line, topologicalSortLineText(step));
    }
  });

  it("points a finished order at the done line, including an empty graph", () => {
    const chain = topologicalSortSteps(["A", "B"], [topoEdge("A", "B")]);
    const empty = topologicalSortSteps([], []);
    const single = topologicalSortSteps(["A"], []);
    expect(chain.at(-1)?.action).toBe("done");
    expect(empty.at(-1)?.action).toBe("done");
    expect(single.at(-1)?.action).toBe("done");
    for (const step of [...chain, ...empty, ...single]) {
      expectLine(TOPOLOGICAL_SORT_CODE, step.line, topologicalSortLineText(step));
    }
    expect(chain.at(-1)?.line).toBe(empty.at(-1)?.line);
    expect(chain.at(-1)?.line).toBe(single.at(-1)?.line);
    expect(chain.find((step) => step.action === "dequeue")?.line).not.toBe(chain.at(-1)?.line);
  });

  it("points a leftover cycle at the cycle line, including a full cycle and a cycle after a prefix", () => {
    const full = topologicalSortSteps(
      ["A", "B", "C"],
      [topoEdge("A", "B"), topoEdge("B", "C"), topoEdge("C", "A")],
    );
    const partial = topologicalSortSteps(
      ["A", "B", "C", "D"],
      [topoEdge("A", "B"), topoEdge("B", "C"), topoEdge("C", "B")],
    );
    expect(full.map((step) => step.action)).toEqual(["degrees", "ready", "cycle"]);
    expect(partial.at(-1)?.action).toBe("cycle");
    expect(partial.at(-1)?.remaining).toEqual(["B", "C"]);
    for (const step of [...full, ...partial]) {
      expectLine(TOPOLOGICAL_SORT_CODE, step.line, topologicalSortLineText(step));
    }
    expect(full.at(-1)?.line).toBe(partial.at(-1)?.line);
    expect(full.find((step) => step.action === "ready")?.line).not.toBe(full.at(-1)?.line);
    expect(partial.find((step) => step.action === "dequeue")?.line).not.toBe(partial.at(-1)?.line);
  });

  it("keeps every action inside the listing", () => {
    const scripts: { nodes: readonly string[]; edges: readonly TopologicalSortEdge[] }[] = [
      { nodes: [], edges: [] },
      { nodes: ["A"], edges: [] },
      { nodes: ["A", "B", "C"], edges: [topoEdge("A", "B"), topoEdge("B", "C")] },
      {
        nodes: ["A", "B", "C", "D"],
        edges: [topoEdge("A", "B"), topoEdge("A", "C"), topoEdge("B", "D"), topoEdge("C", "D")],
      },
      { nodes: ["A", "B", "C", "D"], edges: [topoEdge("A", "B"), topoEdge("C", "D")] },
      { nodes: ["C", "A", "B"], edges: [topoEdge("A", "B"), topoEdge("C", "B")] },
      { nodes: ["A", "B", "C"], edges: [topoEdge("A", "B"), topoEdge("B", "C"), topoEdge("C", "A")] },
      {
        nodes: ["A", "B", "C", "D"],
        edges: [topoEdge("A", "B"), topoEdge("B", "C"), topoEdge("C", "B")],
      },
    ];
    const seen = new Set<TopologicalSortAction>();
    let sawDegrees = false;
    let sawReady = false;
    let sawDequeue = false;
    let sawDecrement = false;
    let sawEnqueue = false;
    let sawDone = false;
    let sawCycle = false;
    let degreesLine: number | null = null;
    let readyLine: number | null = null;
    let dequeueLine: number | null = null;
    let decrementLine: number | null = null;
    let enqueueLine: number | null = null;
    let doneLine: number | null = null;
    let cycleLine: number | null = null;
    for (const script of scripts) {
      const steps = topologicalSortSteps(script.nodes, script.edges);
      expect(steps.length).toBeGreaterThan(0);
      for (const step of steps) {
        expectLine(TOPOLOGICAL_SORT_CODE, step.line, topologicalSortLineText(step));
        seen.add(step.action);
        if (step.action === "degrees") {
          sawDegrees = true;
          degreesLine = step.line;
        }
        if (step.action === "ready") {
          sawReady = true;
          readyLine = step.line;
        }
        if (step.action === "dequeue") {
          sawDequeue = true;
          dequeueLine = step.line;
        }
        if (step.action === "decrement") {
          sawDecrement = true;
          decrementLine = step.line;
        }
        if (step.action === "enqueue") {
          sawEnqueue = true;
          enqueueLine = step.line;
        }
        if (step.action === "done") {
          sawDone = true;
          doneLine = step.line;
        }
        if (step.action === "cycle") {
          sawCycle = true;
          cycleLine = step.line;
        }
      }
    }
    expect([...seen].sort()).toEqual(
      ["cycle", "decrement", "degrees", "dequeue", "done", "enqueue", "ready"].sort(),
    );
    expect(sawDegrees).toBe(true);
    expect(sawReady).toBe(true);
    expect(sawDequeue).toBe(true);
    expect(sawDecrement).toBe(true);
    expect(sawEnqueue).toBe(true);
    expect(sawDone).toBe(true);
    expect(sawCycle).toBe(true);
    expect(degreesLine).not.toBeNull();
    expect(readyLine).not.toBeNull();
    expect(dequeueLine).not.toBeNull();
    expect(decrementLine).not.toBeNull();
    expect(enqueueLine).not.toBeNull();
    expect(doneLine).not.toBeNull();
    expect(cycleLine).not.toBeNull();
    expect(
      new Set([degreesLine, readyLine, dequeueLine, decrementLine, enqueueLine, doneLine, cycleLine]).size,
    ).toBe(7);
  });
});

describe("highlighted line", () => {
  it("marks an in-range index and ignores an empty or invalid one", () => {
    const listing = BINARY_SEARCH_CODE;
    expect(highlightedLine(listing, null)).toBeNull();
    expect(highlightedLine(listing, 0)).toBe(0);
    expect(highlightedLine(listing, listing.lines.length - 1)).toBe(listing.lines.length - 1);
    expect(highlightedLine(listing, -1)).toBeNull();
    expect(highlightedLine(listing, listing.lines.length)).toBeNull();
    expect(highlightedLine(listing, 1.5)).toBeNull();
    expect(highlightedLine(listing, Number.NaN)).toBeNull();
  });

  it("rejects a line outside the listing", () => {
    expect(() => codeLine(BINARY_SEARCH_CODE, -1)).toThrow(RangeError);
    expect(() => codeLine(BINARY_SEARCH_CODE, BINARY_SEARCH_CODE.lines.length)).toThrow(RangeError);
    expect(() => codeLine(INSERTION_SORT_CODE, 1.5)).toThrow(RangeError);
  });
});
