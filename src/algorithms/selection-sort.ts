import { codeLine, type CodeListing, type CodeStep } from "../code-panel.ts";

export type SelectionSortAction = "start" | "min" | "compare" | "swap" | "done";

/**
 * Short selection sort pseudocode.
 * Start is the outer loop, a min step names the current minimum, a comparison
 * is the scan test, a swap seats that minimum, and done is the finished array.
 * The opening `min <- i` and a later `min <- j` are different lines. The inner
 * loop header sits inside the compare step. A swap of an index with itself is
 * omitted, because the array does not change.
 */
export const SELECTION_SORT_CODE: CodeListing = {
  lines: Object.freeze([
    "for i <- 0 to n - 2",
    "    min <- i",
    "    for j <- i + 1 to n - 1",
    "        if a[j] < a[min]",
    "            min <- j",
    "    swap a[i] and a[min]",
    "the array is sorted",
  ]),
};

const SELECTION_SORT_LINE = {
  start: 0,
  min: 1,
  compare: 3,
  swap: 5,
  done: 6,
} as const satisfies Record<SelectionSortAction, number>;

/** A later minimum replaces the opening one. */
const SELECTION_SORT_UPDATE_MIN_LINE = 4;

export interface SelectionSortStep extends CodeStep {
  readonly values: readonly number[];
  /**
   * Leading positions already in their final place.
   * Indices in `[0, sortedPrefix)` hold the smallest values, in order.
   * On start this is 0. After a pass seats index `i`, it is `i + 1`.
   */
  readonly sortedPrefix: number;
  /**
   * Index of the current minimum in the unsorted suffix.
   * On a swap, this is the index that held the minimum before the exchange.
   * Null on start and done.
   */
  readonly minIndex: number | null;
  /** Index being compared with the current minimum. Null except on a compare. */
  readonly scanIndex: number | null;
  /**
   * On a compare step, whether the scanned value is strictly smaller than the
   * current minimum. Null otherwise. Equal values leave the earlier minimum.
   */
  readonly smaller: boolean | null;
  readonly action: SelectionSortAction;
  /** 0-based index into `SELECTION_SORT_CODE.lines`. */
  readonly line: number;
  readonly message: string;
}

/**
 * Record every minimum, comparison, and swap of selection sort.
 * Each pass takes the next unsorted index as the opening minimum, then scans
 * the rest of the array. A strictly smaller value becomes the new minimum.
 * After the scan, that minimum swaps into the pass index unless it is already
 * there. The caller's array is copied, and each arrangement is frozen, so later
 * edits do not rewrite old steps.
 */
export function selectionSortSteps(input: readonly number[]): SelectionSortStep[] {
  if (input.some((value) => !Number.isFinite(value))) {
    throw new RangeError("selectionSortSteps expects finite numbers.");
  }

  const working = input.slice();
  const length = working.length;
  if (length <= 1) {
    return [step(freeze(working), length, null, null, null, "done")];
  }

  let values = freeze(working.slice());
  const steps: SelectionSortStep[] = [step(values, 0, null, null, null, "start")];

  for (let index = 0; index < length - 1; index += 1) {
    let minIndex = index;
    steps.push(step(values, index, minIndex, null, null, "min"));

    for (let scan = index + 1; scan < length; scan += 1) {
      const scanValue = working[scan];
      const minValue = working[minIndex];
      if (scanValue === undefined || minValue === undefined) {
        throw new RangeError("Sort index fell outside the array.");
      }
      const smaller = scanValue < minValue;
      steps.push(step(values, index, minIndex, scan, smaller, "compare"));
      if (!smaller) continue;
      minIndex = scan;
      steps.push(step(values, index, minIndex, null, null, "min"));
    }

    if (minIndex !== index) {
      const held = working[index];
      const chosen = working[minIndex];
      if (held === undefined || chosen === undefined) {
        throw new RangeError("Sort index fell outside the array.");
      }
      working[index] = chosen;
      working[minIndex] = held;
      values = freeze(working.slice());
      steps.push(step(values, index + 1, minIndex, null, null, "swap"));
    }
  }

  steps.push(step(values, length, null, null, null, "done"));
  return steps;
}

function freeze(values: readonly number[]): readonly number[] {
  return Object.freeze(values.slice());
}

function step(
  values: readonly number[],
  sortedPrefix: number,
  minIndex: number | null,
  scanIndex: number | null,
  smaller: boolean | null,
  action: SelectionSortAction,
): SelectionSortStep {
  return {
    values,
    sortedPrefix,
    minIndex,
    scanIndex,
    smaller,
    action,
    line: codeLine(SELECTION_SORT_CODE, lineFor(action, minIndex, sortedPrefix)),
    message: describe(values, sortedPrefix, minIndex, scanIndex, smaller, action),
  };
}

/**
 * The opening minimum of a pass is `min <- i`. A later minimum is `min <- j`.
 */
function lineFor(
  action: SelectionSortAction,
  minIndex: number | null,
  sortedPrefix: number,
): number {
  if (action === "min" && minIndex !== null && minIndex !== sortedPrefix) {
    return SELECTION_SORT_UPDATE_MIN_LINE;
  }
  return SELECTION_SORT_LINE[action];
}

function describe(
  values: readonly number[],
  sortedPrefix: number,
  minIndex: number | null,
  scanIndex: number | null,
  smaller: boolean | null,
  action: SelectionSortAction,
): string {
  switch (action) {
    case "start":
      return `Start with ${values.length} values. Each pass selects the smallest remaining value and swaps it into the next open index.`;
    case "done":
      if (values.length === 0) return "The array is empty, so it is already sorted.";
      if (values.length === 1) return "The only value is already sorted.";
      return "Every pass has seated its minimum. The array is sorted.";
    case "min": {
      const chosen = readIndex(values, minIndex);
      if (chosen.index === sortedPrefix) {
        return `Index ${chosen.index} holds ${chosen.value}. Take it as the minimum for this pass.`;
      }
      return `Index ${chosen.index} holds ${chosen.value}, a new minimum for this pass.`;
    }
    case "compare": {
      const scanned = readIndex(values, scanIndex);
      const current = readIndex(values, minIndex);
      if (smaller === null) {
        throw new RangeError("A comparison step is missing its result.");
      }
      if (smaller) {
        return `Index ${scanned.index} holds ${scanned.value}, which is smaller than ${current.value} at index ${current.index}. It becomes the new minimum.`;
      }
      if (scanned.value === current.value) {
        return `Index ${scanned.index} holds ${scanned.value}, which is equal to ${current.value} at index ${current.index}. The earlier minimum stays.`;
      }
      return `Index ${scanned.index} holds ${scanned.value}, which is greater than ${current.value} at index ${current.index}. The minimum stays at index ${current.index}.`;
    }
    case "swap": {
      const source = readIndex(values, minIndex);
      const seat = sortedPrefix - 1;
      const seated = readIndex(values, seat);
      if (source.index <= seat) {
        throw new RangeError("A swap is missing the index it seats.");
      }
      return `Swap indices ${seat} and ${source.index}. ${seated.value} is now at index ${seat}, its final position. The sorted prefix covers indices 0 through ${seat}.`;
    }
    default: {
      const unexpected: never = action;
      throw new Error(`Unexpected selection sort action: ${String(unexpected)}`);
    }
  }
}

function readIndex(
  values: readonly number[],
  index: number | null,
): { index: number; value: number } {
  if (index === null) {
    throw new RangeError("A selection sort step is missing its index.");
  }
  const value = values[index];
  if (value === undefined) {
    throw new RangeError("A selection sort step is missing its index.");
  }
  return { index, value };
}
