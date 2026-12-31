import { mountBinarySearch } from "./binary-search-view.ts";
import { mountBst } from "./bst-view.ts";
import { mountBubbleSort } from "./bubble-sort-view.ts";
import { mountGridAstar, mountGridBfs, mountGridDfs, mountGridDijkstra } from "./grid-view.ts";
import { mountHeap } from "./heap-view.ts";
import { mountInsertionSort } from "./insertion-sort-view.ts";
import { mountSelectionSort } from "./selection-sort-view.ts";
import { mountMergeSort } from "./merge-sort-view.ts";
import { mountQuickSort } from "./quicksort-view.ts";
import { mountLinkedList } from "./linked-list-view.ts";
import { mountQueue } from "./queue-view.ts";
import { mountStack } from "./stack-view.ts";
import { mountTopologicalSort } from "./topological-sort-view.ts";

type AlgorithmId =
  | "binary-search"
  | "insertion-sort"
  | "selection-sort"
  | "bubble-sort"
  | "merge-sort"
  | "quicksort"
  | "stack"
  | "queue"
  | "linked-list"
  | "bst"
  | "heap"
  | "grid-bfs"
  | "grid-dfs"
  | "grid-dijkstra"
  | "grid-astar"
  | "topological-sort";

const ALGORITHMS: readonly { id: AlgorithmId; label: string }[] = [
  { id: "binary-search", label: "Binary search" },
  { id: "insertion-sort", label: "Insertion sort" },
  { id: "selection-sort", label: "Selection sort" },
  { id: "bubble-sort", label: "Bubble sort" },
  { id: "merge-sort", label: "Merge sort" },
  { id: "quicksort", label: "Quicksort" },
  { id: "stack", label: "Stack" },
  { id: "queue", label: "Queue" },
  { id: "linked-list", label: "Linked list" },
  { id: "bst", label: "Binary search tree" },
  { id: "heap", label: "Binary min-heap" },
  { id: "grid-bfs", label: "Grid BFS" },
  { id: "grid-dfs", label: "Grid DFS" },
  { id: "grid-dijkstra", label: "Grid Dijkstra" },
  { id: "grid-astar", label: "Grid A*" },
  { id: "topological-sort", label: "Topological sort" },
];

export function mountApp(root: HTMLElement): void {
  root.replaceChildren();

  const header = document.createElement("header");
  header.className = "top";
  header.innerHTML = `
    <p class="kicker">CS courses</p>
    <h1>Algo Visualizer</h1>
    <p class="lede">
      Watch an algorithm make one decision at a time. Step generators stay
      pure so each course topic can be tested without the page.
    </p>
  `;

  const switcher = document.createElement("nav");
  switcher.className = "switcher";
  switcher.setAttribute("aria-label", "Algorithm");

  const stage = document.createElement("section");
  stage.className = "stage";
  stage.id = "stage";
  stage.setAttribute("aria-label", "Visualization");

  const buttons = new Map<AlgorithmId, HTMLButtonElement>();
  let selected: AlgorithmId | null = null;
  let unmount = (): void => {};

  const select = (id: AlgorithmId): void => {
    if (id === selected) return;
    unmount();
    unmount = mountAlgorithm(stage, id);
    selected = id;
    for (const [key, button] of buttons) {
      button.setAttribute("aria-pressed", key === id ? "true" : "false");
    }
  };

  for (const algorithm of ALGORITHMS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = algorithm.label;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      select(algorithm.id);
    });
    buttons.set(algorithm.id, button);
    switcher.append(button);
  }

  root.append(header, switcher, stage);
  select("binary-search");
}

function mountAlgorithm(stage: HTMLElement, id: AlgorithmId): () => void {
  switch (id) {
    case "binary-search":
      return mountBinarySearch(stage);
    case "insertion-sort":
      return mountInsertionSort(stage);
    case "selection-sort":
      return mountSelectionSort(stage);
    case "bubble-sort":
      return mountBubbleSort(stage);
    case "merge-sort":
      return mountMergeSort(stage);
    case "quicksort":
      return mountQuickSort(stage);
    case "stack":
      return mountStack(stage);
    case "queue":
      return mountQueue(stage);
    case "linked-list":
      return mountLinkedList(stage);
    case "bst":
      return mountBst(stage);
    case "heap":
      return mountHeap(stage);
    case "grid-bfs":
      return mountGridBfs(stage);
    case "grid-dfs":
      return mountGridDfs(stage);
    case "grid-dijkstra":
      return mountGridDijkstra(stage);
    case "grid-astar":
      return mountGridAstar(stage);
    case "topological-sort":
      return mountTopologicalSort(stage);
    default: {
      const unexpected: never = id;
      throw new Error(`Unexpected algorithm: ${String(unexpected)}`);
    }
  }
}
