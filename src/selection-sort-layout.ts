import type { SelectionSortStep } from "./algorithms/selection-sort.ts";

/** Height of every bar when every value is equal, in pixels. */
export const SELECTION_SORT_FLAT_HEIGHT = 72;
/** Height of the shortest bar when values differ, in pixels. */
export const SELECTION_SORT_MIN_HEIGHT = 24;
/** Extra pixels from the shortest bar to the tallest. */
export const SELECTION_SORT_HEIGHT_SPAN = 96;

/** What a bar is doing on this step. A bar has at most one mark. */
export type SelectionSortMark = "minimum" | "compare" | "swap";

export interface SelectionSortBar {
  readonly index: number;
  readonly value: number;
  readonly height: number;
  /** True when this index is already in its final place. */
  readonly prefix: boolean;
  /** True on the right edge of the sorted prefix while unsorted values remain. */
  readonly boundary: boolean;
  readonly mark: SelectionSortMark | null;
}

export interface SelectionSortFrame {
  readonly bars: readonly SelectionSortBar[];
  readonly empty: boolean;
}

/**
 * Map one selection sort step onto bar heights and highlights.
 * Indices in `[0, sortedPrefix)` are seated. The bar just before the unsorted
 * suffix is the boundary while values remain. A min step marks the current
 * minimum. A compare step marks that minimum and the scanned index. A swap
 * marks the index that was just seated and the index the minimum came from.
 * The step's array is not mutated. Bar heights use the same scale as the
 * other sorting views.
 */
export function selectionSortFrame(step: SelectionSortStep): SelectionSortFrame {
  if (step.values.some((value) => !Number.isFinite(value))) {
    throw new RangeError("A selection sort frame expects finite numbers.");
  }
  const length = step.values.length;
  if (!Number.isInteger(step.sortedPrefix) || step.sortedPrefix < 0 || step.sortedPrefix > length) {
    throw new RangeError("A selection sort frame has a sorted prefix outside the array.");
  }
  assertAction(step, length);

  const { min, max } = rangeOf(step.values);
  const bars = step.values.map((value, index) => ({
    index,
    value,
    height: barHeight(value, min, max),
    prefix: index < step.sortedPrefix,
    boundary: index === step.sortedPrefix - 1 && step.sortedPrefix < length,
    mark: markAt(step, index),
  }));
  return { bars, empty: length === 0 };
}

/** Classes for one bar, apart from the base `bar` class. */
export function selectionSortBarClasses(
  bar: Pick<SelectionSortBar, "prefix" | "boundary" | "mark">,
): readonly string[] {
  const classes: string[] = [];
  if (bar.prefix) classes.push("in-prefix");
  if (bar.boundary) classes.push("is-boundary");
  switch (bar.mark) {
    case null:
      break;
    case "minimum":
      classes.push("is-min");
      break;
    case "compare":
      classes.push("is-compare");
      break;
    case "swap":
      classes.push("is-swap");
      break;
    default: {
      const unexpected: never = bar.mark;
      throw new Error(`Unexpected selection sort mark: ${String(unexpected)}`);
    }
  }
  return classes;
}

function assertAction(step: SelectionSortStep, length: number): void {
  switch (step.action) {
    case "start":
    case "done":
      if (step.minIndex !== null || step.scanIndex !== null || step.smaller !== null) {
        throw new RangeError("A selection sort frame has indexes on a step that does not use them.");
      }
      return;
    case "min":
      assertIndex(step.minIndex, length, "minimum");
      if (step.minIndex !== null && step.minIndex < step.sortedPrefix) {
        throw new RangeError("A selection sort minimum sits inside the sorted prefix.");
      }
      assertNoScan(step);
      return;
    case "compare":
      assertIndex(step.minIndex, length, "minimum");
      assertIndex(step.scanIndex, length, "scan");
      if (step.minIndex !== null && step.minIndex < step.sortedPrefix) {
        throw new RangeError("A selection sort minimum sits inside the sorted prefix.");
      }
      if (step.scanIndex !== null && step.scanIndex <= step.sortedPrefix) {
        throw new RangeError("A selection sort scan stays in the unsorted suffix.");
      }
      if (step.scanIndex === step.minIndex) {
        throw new RangeError("A selection sort scan compares an index with itself.");
      }
      if (typeof step.smaller !== "boolean") {
        throw new RangeError("A selection sort comparison is missing its result.");
      }
      return;
    case "swap":
      if (step.sortedPrefix < 1 || step.sortedPrefix >= length) {
        throw new RangeError("A selection sort swap is missing the index it seats.");
      }
      assertIndex(step.minIndex, length, "minimum");
      if (step.minIndex !== null && step.minIndex <= step.sortedPrefix - 1) {
        throw new RangeError("A selection sort swap is missing the index it seats.");
      }
      assertNoScan(step);
      return;
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected selection sort action: ${String(unexpected)}`);
    }
  }
}

function assertNoScan(step: SelectionSortStep): void {
  if (step.scanIndex !== null || step.smaller !== null) {
    throw new RangeError("A selection sort frame has a scan on a step that does not compare.");
  }
}

function assertIndex(index: number | null, length: number, label: string): void {
  if (index === null || !Number.isInteger(index) || index < 0 || index >= length) {
    throw new RangeError(`A selection sort frame is missing its ${label}.`);
  }
}

function markAt(step: SelectionSortStep, index: number): SelectionSortMark | null {
  switch (step.action) {
    case "start":
    case "done":
      return null;
    case "min":
      return index === step.minIndex ? "minimum" : null;
    case "compare":
      if (index === step.scanIndex) return "compare";
      if (index === step.minIndex) return "minimum";
      return null;
    case "swap":
      if (index === step.sortedPrefix - 1 || index === step.minIndex) return "swap";
      return null;
    default: {
      const unexpected: never = step.action;
      throw new Error(`Unexpected selection sort action: ${String(unexpected)}`);
    }
  }
}

function barHeight(value: number, min: number, max: number): number {
  if (min === max) return SELECTION_SORT_FLAT_HEIGHT;
  const ratio = (value - min) / (max - min);
  return Math.round(SELECTION_SORT_MIN_HEIGHT + ratio * SELECTION_SORT_HEIGHT_SPAN);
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
