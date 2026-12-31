import { codeLine, type CodeListing, type CodeStep } from "../code-panel.ts";

export type BubbleSortAction = "start" | "compare" | "swap" | "pass" | "early" | "done";

/**
 * Short bubble sort pseudocode.
 * Start is the outer loop, a comparison is the adjacent test, a swap is the
 * exchange, a pass is the end of a bubbling sweep, early is a sweep that
 * made no swaps, and done is the finished array. The inner loop header and
 * the flag that records a swap sit inside those steps.
 */
export const BUBBLE_SORT_CODE: CodeListing = {
  lines: Object.freeze([
    "for i <- 0 to n - 2",
    "    swapped <- false",
    "    for j <- 0 to n - i - 2",
    "        if a[j] > a[j + 1]",
    "            swap a[j] and a[j + 1]",
    "            swapped <- true",
    "    if not swapped then the array is sorted",
    "    the value at n - i - 1 is in its final place",
    "the array is sorted",
  ]),
};

const BUBBLE_SORT_LINE = {
  start: 0,
  compare: 3,
  swap: 4,
  early: 6,
  pass: 7,
  done: 8,
} as const satisfies Record<BubbleSortAction, number>;

export interface BubbleSortStep extends CodeStep {
  readonly values: readonly number[];
  /**
   * Trailing positions already in their final place.
   * Indices in `[length - sortedSuffix, length)` hold the largest values, in order.
   * On start this is 0. After a pass seats the last unsorted index, it grows by 1.
   * On an early exit and on done, it is the full length.
   */
  readonly sortedSuffix: number;
  /** Left index of a comparison or swap. Null except on those steps. */
  readonly left: number | null;
  /** Right index of a comparison or swap. Always `left + 1` when set. */
  readonly right: number | null;
  /**
   * On a compare step, whether the left value is strictly greater than the
   * right value. Null otherwise. Equal values stay in place.
   */
  readonly outOfOrder: boolean | null;
  readonly action: BubbleSortAction;
  /** 0-based index into `BUBBLE_SORT_CODE.lines`. */
  readonly line: number;
  readonly message: string;
}

/**
 * Record every comparison, adjacent swap, and pass of bubble sort.
 * Each pass walks the unsorted prefix and swaps a pair when the left value
 * is strictly greater. After a pass that swapped, the last unsorted index
 * holds the largest remaining value. A pass that makes no swaps means the
 * rest of the array is already in order, so the sort stops. The caller's
 * array is copied, and each arrangement is frozen, so later edits do not
 * rewrite old steps.
 */
export function bubbleSortSteps(input: readonly number[]): BubbleSortStep[] {
  if (input.some((value) => !Number.isFinite(value))) {
    throw new RangeError("bubbleSortSteps expects finite numbers.");
  }

  const working = input.slice();
  const length = working.length;
  if (length <= 1) {
    return [step(freeze(working), length, null, null, null, "done")];
  }

  let values = freeze(working.slice());
  let sortedSuffix = 0;
  const steps: BubbleSortStep[] = [step(values, 0, null, null, null, "start")];

  for (let pass = 0; pass < length - 1; pass += 1) {
    let swapped = false;
    const last = length - pass - 1;
    for (let left = 0; left < last; left += 1) {
      const right = left + 1;
      const leftValue = working[left];
      const rightValue = working[right];
      if (leftValue === undefined || rightValue === undefined) {
        throw new RangeError("Sort index fell outside the array.");
      }
      const outOfOrder = leftValue > rightValue;
      steps.push(step(values, sortedSuffix, left, right, outOfOrder, "compare"));
      if (!outOfOrder) continue;

      working[left] = rightValue;
      working[right] = leftValue;
      values = freeze(working.slice());
      swapped = true;
      steps.push(step(values, sortedSuffix, left, right, null, "swap"));
    }

    if (!swapped) {
      sortedSuffix = length;
      steps.push(step(values, sortedSuffix, null, null, null, "early"));
      break;
    }

    sortedSuffix = pass + 1;
    steps.push(step(values, sortedSuffix, null, null, null, "pass"));
  }

  steps.push(step(values, length, null, null, null, "done"));
  return steps;
}

function freeze(values: readonly number[]): readonly number[] {
  return Object.freeze(values.slice());
}

function step(
  values: readonly number[],
  sortedSuffix: number,
  left: number | null,
  right: number | null,
  outOfOrder: boolean | null,
  action: BubbleSortAction,
): BubbleSortStep {
  return {
    values,
    sortedSuffix,
    left,
    right,
    outOfOrder,
    action,
    line: codeLine(BUBBLE_SORT_CODE, BUBBLE_SORT_LINE[action]),
    message: describe(values, sortedSuffix, left, right, outOfOrder, action),
  };
}

function describe(
  values: readonly number[],
  sortedSuffix: number,
  left: number | null,
  right: number | null,
  outOfOrder: boolean | null,
  action: BubbleSortAction,
): string {
  switch (action) {
    case "start":
      return `Start with ${values.length} values. Each pass bubbles the largest remaining value to the end of the unsorted range.`;
    case "done":
      if (values.length === 0) return "The array is empty, so it is already sorted.";
      if (values.length === 1) return "The only value is already sorted.";
      return "Every pass has seated its largest remaining value. The array is sorted.";
    case "compare": {
      const pair = readPair(values, left, right);
      if (outOfOrder === null) {
        throw new RangeError("A comparison step is missing its result.");
      }
      if (outOfOrder) {
        return `Index ${pair.left} holds ${pair.leftValue}, which is greater than ${pair.rightValue} at index ${pair.right}. Swap them so the larger value moves right.`;
      }
      if (pair.leftValue === pair.rightValue) {
        return `Index ${pair.left} holds ${pair.leftValue}, which is equal to ${pair.rightValue} at index ${pair.right}. Leave them in place.`;
      }
      return `Index ${pair.left} holds ${pair.leftValue}, which is less than ${pair.rightValue} at index ${pair.right}. Leave them in place.`;
    }
    case "swap": {
      const pair = readPair(values, left, right);
      return `Swap indices ${pair.left} and ${pair.right}. ${pair.rightValue} moves right to index ${pair.right}.`;
    }
    case "pass": {
      const seat = values.length - sortedSuffix;
      const seated = readIndex(values, seat);
      return `This pass swapped at least once. Index ${seated.index} now holds ${seated.value}, its final position. The sorted suffix covers indices ${seat} through ${values.length - 1}.`;
    }
    case "early":
      return "This pass made no swaps. The remaining values are already in order, so the array is sorted.";
    default: {
      const unexpected: never = action;
      throw new Error(`Unexpected bubble sort action: ${String(unexpected)}`);
    }
  }
}

function readPair(
  values: readonly number[],
  left: number | null,
  right: number | null,
): { left: number; right: number; leftValue: number; rightValue: number } {
  if (left === null || right === null) {
    throw new RangeError("A comparison or swap is missing its pair.");
  }
  const leftValue = values[left];
  const rightValue = values[right];
  if (leftValue === undefined || rightValue === undefined) {
    throw new RangeError("A comparison or swap is missing its pair.");
  }
  return { left, right, leftValue, rightValue };
}

function readIndex(
  values: readonly number[],
  index: number,
): { index: number; value: number } {
  const value = values[index];
  if (value === undefined) {
    throw new RangeError("A bubble sort step is missing its index.");
  }
  return { index, value };
}
