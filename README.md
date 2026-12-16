# algo-visualizer

Interactive visualizer for the algorithms and data structures taught in undergraduate CS courses. Each algorithm is a pure step generator, covered by Vitest, and the page only plays those steps.

## Setup

```bash
npm install
npm run dev    # http://127.0.0.1:5173
npm test
npm run build
```

## What's here

- Vite + TypeScript app shell
- Binary search step generator (`src/algorithms/binary-search.ts`)
- Insertion sort step generator (`src/algorithms/insertion-sort.ts`)
- Merge sort step generator (`src/algorithms/merge-sort.ts`)
- Quicksort step generator (`src/algorithms/quicksort.ts`)
- Stack step generator (`src/algorithms/stack.ts`)
- Queue step generator (`src/algorithms/queue.ts`)
- Linked list step generator (`src/algorithms/linked-list.ts`)
- Binary search tree step generator (`src/algorithms/bst.ts`)
- Binary min-heap step generator (`src/algorithms/heap.ts`)
- Grid breadth-first search step generator (`src/algorithms/grid-bfs.ts`) and a grid that plays it
- Grid depth-first search step generator (`src/algorithms/grid-dfs.ts`) and a grid that plays it
- A player that switches between binary search, insertion sort, merge sort, quicksort, stack, queue, linked list, binary search tree, binary min-heap, grid breadth-first search, and grid depth-first search, using shared playback controls (`src/playback.ts`): play, pause, speed, previous, and next. Previous pauses playback and is disabled on the first step. The left and right arrow keys step too. With Predict next step on, the panel shows a score of how many answers were right. Stepping back dismisses an open question and leaves that score as it is.

The binary search generator assumes a non-decreasing array of finite numbers. It records the opening window, every midpoint probe, and either the matching index or an empty window. Each step includes the pseudocode line for that moment, and the page highlights it. With Predict next step on, the page asks what happens next before it advances.

The insertion sort generator takes any array of finite numbers and does not mutate it. It records the starting array, every comparison, every adjacent swap, and the sorted-prefix boundary, and it ends on the sorted array. Each step includes the pseudocode line for that moment, and the page highlights it. With Predict next step on, the page asks whether the next step compares, swaps, or finishes before it advances.

The merge sort generator takes any array of finite numbers and does not mutate it. It records the starting array, every split of a subarray, every comparison while two sorted halves are merged, and every write back into the array, and it ends on the sorted array. Each step includes the pseudocode line for that moment, and the page highlights it. With Predict next step on, the page asks whether the next step splits, compares, writes, or finishes before it advances.

The quicksort generator takes any array of finite numbers and does not mutate it. It uses Lomuto partition, with the last element of the active range as the pivot. It records the starting array, the active subarray range, each pivot choice, every comparison, every swap, and the pivot's final position, and it ends on the sorted array. Each step includes the pseudocode line for that moment, and the page highlights it. With Predict next step on, the page asks whether the next step chooses a pivot, compares against it, swaps, places the pivot, or finishes before it advances.

The stack generator takes a list of push, pop, and peek operations and an optional starting stack, and does not mutate either. It records the starting stack, each operation, the pushed, popped, or peeked value, an underflow when pop or peek hits an empty stack, and the stack contents after each operation. With Predict next step on, the page asks whether the next step pushes, pops, peeks, or underflows before it advances.

The queue generator takes a list of enqueue, dequeue, and peek operations and an optional starting queue, and does not mutate either. It records the starting queue, each operation, the enqueued, dequeued, or peeked value, an underflow when dequeue or peek hits an empty queue, and the queue contents (front to back) after each operation. With Predict next step on, the page asks whether the next step enqueues, dequeues, peeks, or underflows before it advances.

The linked list generator takes a list of insert-head, insert-tail, search, and delete operations and an optional starting list, and does not mutate either. It records the starting list, each operation, the inserted, found, or deleted value and its index, a miss when search or delete does not find the value, and the list contents (head to tail) after each operation. Search and delete use the first match. With Predict next step on, the page asks whether the next step inserts at the head, inserts at the tail, finds a value, deletes a value, or misses before it advances.

The binary search tree generator takes a list of insert and search operations and does not mutate it. It records the empty tree, every comparison, every move to an existing left or right child, each inserted node, a duplicate when an insert meets a value already in the tree, and found or not-found for a search. Duplicates are not inserted: an equal value stops the walk and the tree stays as it was, so the shape depends on the first time each value is inserted. With Predict next step on, the page asks whether the next step compares with a node, goes left, goes right, inserts a new leaf, leaves a duplicate uninserted, finds the value, or reports that it is not in the tree before it advances.

The binary min-heap generator takes a list of insert, extract-min, and peek operations and an optional starting heap, and does not mutate either. It records the starting heap, each operation, sift-up comparisons and swaps on insert, root removal, the move of the last value to the root, and sift-down comparisons and swaps on extract-min, an underflow when extract-min or peek hits an empty heap, and the heap array after each operation. The starting array must already be a min-heap, stored with the parent before its children. Equal values do not swap. With Predict next step on, the page asks whether the next step inserts, compares a node with its parent or child, swaps, extracts the minimum, moves the last value to the root, peeks, or underflows before it advances.

The grid breadth-first search generator takes a small rectangular grid of open cells and walls, a start cell, and a goal cell, and does not mutate them. It searches four ways from each cell: up, then right, then down, then left. It records each enqueue, each visit when a cell is dequeued, the frontier from front to back, and the visited cells in the order they were dequeued. A cell joins the frontier once, and it is not enqueued again. When the goal is dequeued, it records a shortest path from the start to the goal. If the frontier empties first, it records that there is no path. The start and the goal must be open cells on the grid. The page plays these steps: walls stay blocked, frontier and visited cells are colored, the current cell is marked, and the shortest path is colored when the goal is found. With Predict next step on, the page asks whether the next step dequeues a cell, enqueues a neighbor, reaches the goal, or finishes with no path before it advances.

The grid depth-first search generator takes the same kind of grid, start, and goal, and does not mutate them. It searches with an explicit stack, looking up, then right, then down, then left. The first open neighbor in that order is pushed last, so it is popped first. It records each push, each visit when a cell is popped, a backtrack when the popped cell is not a child of the cell just visited, the stack from bottom to top, and the visited cells in the order they were popped. A cell on the stack is the frontier and is not visited yet. A cell joins the stack once, and it is not pushed again. When the goal is popped, it records the path the search followed from the start to the goal, which can be longer than a shortest path. If the stack empties first, it records that there is no path. The start and the goal must be open cells on the grid. The page plays these steps: walls stay blocked, cells on the stack are the frontier, visited cells are colored, a backtrack marks the cell the search returned to, the current cell is marked, and the path the search followed is colored when the goal is found. With Predict next step on, the page asks whether the next step pops a cell and visits it, backtracks to a cell, pushes a neighbor, reaches the goal, or finishes with no path before it advances.

## How it's built

This project is built with AI pair programming (Cursor agents) under Diogo's direction. Changes land in small increments.

## Roadmap

1. Shared playback controls: play, pause, and speed, reused by every algorithm. **Done.** The controller is `src/playback.ts`. Binary search, insertion sort, merge sort, quicksort, stack, queue, linked list, binary search tree, binary min-heap, grid breadth-first search, and grid depth-first search use it, and later algorithms should too.
2. Sorting: insertion sort, merge sort, and quicksort. **Done.** The generators are `src/algorithms/insertion-sort.ts`, `src/algorithms/merge-sort.ts`, and `src/algorithms/quicksort.ts`, and the page plays them with the shared controls.
3. Linear structures: stack, queue, and linked list. **Done.** The generators are `src/algorithms/stack.ts`, `src/algorithms/queue.ts`, and `src/algorithms/linked-list.ts`, and the page plays them with the shared controls.
4. Trees: binary search tree insert and search, then heap operations. **Done.** The generators are `src/algorithms/bst.ts` and `src/algorithms/heap.ts`, and the page plays both with the shared controls.
5. Graphs: BFS and DFS on a small grid. **Done.** The generators are `src/algorithms/grid-bfs.ts` and `src/algorithms/grid-dfs.ts`, and the page plays both with the shared controls.
6. A code panel that highlights the line for the current step. **Done.** Binary search, insertion sort, merge sort, quicksort, stack, queue, linked list, binary search tree, binary min-heap, grid breadth-first search, and grid depth-first search have the panel. Their generators (`src/algorithms/binary-search.ts`, `src/algorithms/insertion-sort.ts`, `src/algorithms/merge-sort.ts`, `src/algorithms/quicksort.ts`, `src/algorithms/stack.ts`, `src/algorithms/queue.ts`, `src/algorithms/linked-list.ts`, `src/algorithms/bst.ts`, `src/algorithms/heap.ts`, `src/algorithms/grid-bfs.ts`, `src/algorithms/grid-dfs.ts`) record a line index on each step, and `src/code-panel.ts` highlights that line.
7. Course checks that ask you to predict the next step. **Done.** Binary search asks what happens next before each advance (`src/predict.ts`). Insertion sort asks whether the next step compares, swaps, or finishes (`src/insertion-sort-predict.ts`). Merge sort asks whether the next step splits, compares, writes, or finishes (`src/merge-sort-predict.ts`). Quicksort asks whether the next step chooses a pivot, compares against it, swaps, places the pivot, or finishes (`src/quicksort-predict.ts`). The binary min-heap asks whether the next step inserts, compares a node with its parent or child, swaps, extracts the minimum, moves the last value to the root, peeks, or underflows (`src/heap-predict.ts`). The binary search tree asks whether the next step compares with a node, goes left, goes right, inserts a new leaf, leaves a duplicate uninserted, finds the value, or reports that it is not in the tree (`src/bst-predict.ts`). Grid breadth-first search asks whether the next step dequeues a cell, enqueues a neighbor, reaches the goal, or finishes with no path (`src/grid-bfs-predict.ts`). Grid depth-first search asks whether the next step pops a cell and visits it, backtracks to a cell, pushes a neighbor, reaches the goal, or finishes with no path (`src/grid-dfs-predict.ts`). The stack asks whether the next step pushes, pops, peeks, or underflows (`src/stack-predict.ts`). The queue asks whether the next step enqueues, dequeues, peeks, or underflows (`src/queue-predict.ts`). The linked list asks whether the next step inserts at the head, inserts at the tail, finds a value, deletes a value, or misses (`src/linked-list-predict.ts`).
8. A running score for the course checks. **Done.** Every predict panel shows how many answers were right (`src/predict-score.ts`). Each step counts once, and answering it again replaces the earlier result. The score resets when the trace is run again and when Predict next step is turned off.
9. Step back one step at a time. **Done.** `previous` on the shared controller (`src/playback.ts`) moves back one step and pauses playback, so a running trace does not play forward again on its own. It does nothing on the first step, and every player disables Previous there. An open predict-next-step question is dismissed on the way back. The score keeps answers already given, and answering that step again replaces the earlier result.
