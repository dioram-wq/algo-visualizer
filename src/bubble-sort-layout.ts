import type { BubbleSortStep } from "./algorithms/bubble-sort.ts";

/** Height of every bar when every value is equal, in pixels. */
export const BUBBLE_SORT_FLAT_HEIGHT = 72;
/** Height of the shortest bar when values differ, in pixels. */
export const BUBBLE_SORT_MIN_HEIGHT = 24;
/** Extra pixels from the shortest bar to the tallest. */
export const BUBBLE_SORT_HEIGHT_SPAN = 96;

/** What a bar is doing on this step. A bar has at most one mark. */
export type BubbleSortMark = "compare" | "swap";

export interface BubbleSortBar {
  readonly index: number;
  readonly value: number;
  readonly height: number;
  /** True when this index is already in its final place. */
  readonly suffix: boolean;
  /** True on the last unsorted index while a sorted suffix remains. */
  readonly boundary: boolean;
  readonly mark: BubbleSortMark | null;
}

export interface BubbleSortFrame {
  readonly bars: readonly BubbleSortBar[];
  readonly empty: boolean;
}

/**
 * Map one bubble sort step onto bar heights and highlights.
 * Indices in `[length - sortedSuffix, length)` are seated. The bar just
 * before that suffix is the boundary while unsorted values remain. A compare
 * or swap marks both adjacent indices. The step's array is not mutated.
 * Bar heights use the same scale as the other sorting views.
 */
export function bubbleSortFrame(step: BubbleSortStep): BubbleSortFrame {
  if (step.values.some((value) => !Number.isFinite(value))) {
    throw new RangeError("A bubble sort frame expects finite numbers.");
  }
  const length = step.values.length;
  if (!Number.isInteger(step.sortedSuffix) || step.sortedSuffix < 0 || step.sortedSuffix > length) {
    throw new RangeError("A bubble sort frame has a sorted suffix outside the array.");
  }
  assertAction(step, length);

  const { min, max } = rangeOf(step.values);
  const suffixStart = length - step.sortedSuffix;
  const bars = step.values.map((value, index) => ({
    index,
    value,
    height: barHeight(value, min, max),
    suffix: index >= suffixStart,
    boundary: index === suffixStart - 1 && step.sortedSuffix > 0 && step.sortedSuffix < length,
    mark: markAt(step, index),
  }));
  return { bars, empty: length === 0 };
}

/** Classes for one bar, apart from the base `bar` class. */
export function bubbleSortBarClasses(
  bar: Pick<BubbleSortBar, "suffix" | "boundary" | "mark">,
): readonly string[] {
  const classes: string[] = [];
  if (bar.suffix) classes.push("in-suffix");
  if (bar.boundary) classes.push("is-boundary");
  switch (bar.mark) {
    case null:
      break;
    case "compare":
      classes.push("is-compare");
      break;
    case "swap":
      classes.push("is-swap");
      break;
    default: {
      const unexpected: never = bar.mark;
      throw new Error(`Unexpected bubble sort mark: ${String(unexpected)}`);
    }
  }
  return classes;
}

function assertAction(step: BubbleSortStep, length: number): void {
  switch (step.action) {
    case "start":
      if (step.sortedSuffix !== 0) {
        throw new RangeError("A bubble sort start has a sorted suffix.");
      }
      assertNoPair(step);
      return;
    case "done":
      if (step.sortedSuffix !== length) {
        throw new RangeError("A bubble sort ending is missing its sorted suffix.");
      }
      assertNoPair(step);
      return;
    case "pass":
      if (step.sortedSuffix < 1 || step.sortedSuffix >= length) {
        throw new RangeError("A bubble sort pass is missing the index it seats.");
      }
      assertNoPair(step);
      return;
    case "early":
      if (step.sortedSuffix !== length) {
        throw new RangeError("A bubble sort early exit is missing its sorted suffix.");
      }
      assertNoPair(step);
      return;
    case "compare":
      assertPair(step, length);
      if (typeof step.outOfOrder !== "boolean") {
        throw new RangeError("A bubble sort comparison is missing its result.");
      }
      if (step.left !== null && step.right !== null) {
        const leftValue = step.values[step.left];
        const rightValue = step.values[step.right];
        if (leftValue === undefined || rightValue === undefined) {
          throw new RangeError("A bubble sort frame is missing its pair.");
        }
        if (step.outOfOrder !== leftValue > rightValue) {
          throw new RangeError("A bubble sort comparison does not match its pair.");
        }
      }
      return;
    case "swap":
      assertPair(step, length);
      if (step.outOfOrder !== null) {
        throw new RangeError("A bubble sort swap still records a comparison result.");
      }
      return;
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected bubble sort action: ${String(unexpected)}`);
    }
  }
}

function assertNoPair(step: BubbleSortStep): void {
  if (step.left !== null || step.right !== null || step.outOfOrder !== null) {
    throw new RangeError("A bubble sort frame has a pair on a step that does not compare.");
  }
}

function assertPair(step: BubbleSortStep, length: number): void {
  assertIndex(step.left, length, "left");
  assertIndex(step.right, length, "right");
  if (step.left === null || step.right === null || step.right !== step.left + 1) {
    throw new RangeError("A bubble sort frame is missing its adjacent pair.");
  }
  if (step.right >= length - step.sortedSuffix) {
    throw new RangeError("A bubble sort pair stays in the unsorted prefix.");
  }
}

function assertIndex(index: number | null, length: number, label: string): void {
  if (index === null || !Number.isInteger(index) || index < 0 || index >= length) {
    throw new RangeError(`A bubble sort frame is missing its ${label}.`);
  }
}

function markAt(step: BubbleSortStep, index: number): BubbleSortMark | null {
  switch (step.action) {
    case "start":
    case "pass":
    case "early":
    case "done":
      return null;
    case "compare":
      return index === step.left || index === step.right ? "compare" : null;
    case "swap":
      return index === step.left || index === step.right ? "swap" : null;
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected bubble sort action: ${String(unexpected)}`);
    }
  }
}

function barHeight(value: number, min: number, max: number): number {
  if (min === max) return BUBBLE_SORT_FLAT_HEIGHT;
  const ratio = (value - min) / (max - min);
  return Math.round(BUBBLE_SORT_MIN_HEIGHT + ratio * BUBBLE_SORT_HEIGHT_SPAN);
}

function rangeOf(values: readonly number[]): { min: number; max: number } {
  let min = values[0] ?? 0;
  let max = min;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}
