import { describe, expect, it } from "vitest";
import { selectionSortSteps, type SelectionSortStep } from "./algorithms/selection-sort.ts";
import { parseNumberList } from "./parse-numbers.ts";
import {
  selectionSortBarClasses,
  selectionSortFrame,
  SELECTION_SORT_FLAT_HEIGHT,
  SELECTION_SORT_HEIGHT_SPAN,
  SELECTION_SORT_MIN_HEIGHT,
  type SelectionSortBar,
  type SelectionSortMark,
} from "./selection-sort-layout.ts";
import { DEFAULT_SELECTION_SORT_ARRAY } from "./selection-sort-view.ts";

function at(
  steps: readonly SelectionSortStep[],
  action: SelectionSortStep["action"],
  nth = 0,
): SelectionSortStep {
  const found = steps.filter((step) => step.action === action)[nth];
  if (!found) throw new Error(`missing ${action}`);
  return found;
}

function marks(bars: readonly SelectionSortBar[]): (SelectionSortMark | null)[] {
  return bars.map((bar) => bar.mark);
}

function heightOf(value: number, min: number, max: number): number {
  if (min === max) return SELECTION_SORT_FLAT_HEIGHT;
  const ratio = (value - min) / (max - min);
  return Math.round(SELECTION_SORT_MIN_HEIGHT + ratio * SELECTION_SORT_HEIGHT_SPAN);
}

function expectFrameMatchesStep(step: SelectionSortStep): void {
  const frame = selectionSortFrame(step);
  const values = step.values;
  const min = values.reduce((lowest, value) => Math.min(lowest, value), values[0] ?? 0);
  const max = values.reduce((highest, value) => Math.max(highest, value), values[0] ?? 0);

  expect(frame.empty).toBe(values.length === 0);
  expect(frame.bars.map((bar) => bar.value)).toEqual([...values]);
  expect(frame.bars.map((bar) => bar.index)).toEqual(values.map((_, index) => index));
  expect(frame.bars.map((bar) => bar.height)).toEqual(
    values.map((value) => heightOf(value, min, max)),
  );
  expect(frame.bars.filter((bar) => bar.prefix).map((bar) => bar.index)).toEqual(
    values.map((_, index) => index).filter((index) => index < step.sortedPrefix),
  );
  const boundary = step.sortedPrefix > 0 && step.sortedPrefix < values.length ? step.sortedPrefix - 1 : null;
  expect(frame.bars.filter((bar) => bar.boundary).map((bar) => bar.index)).toEqual(
    boundary === null ? [] : [boundary],
  );

  if (step.action === "start" || step.action === "done") {
    expect(frame.bars.every((bar) => bar.mark === null)).toBe(true);
    return;
  }
  if (step.action === "min") {
    expect(frame.bars.filter((bar) => bar.mark === "minimum").map((bar) => bar.index)).toEqual([
      step.minIndex,
    ]);
    expect(frame.bars.some((bar) => bar.mark === "compare" || bar.mark === "swap")).toBe(false);
    return;
  }
  if (step.action === "compare") {
    expect(frame.bars.find((bar) => bar.mark === "minimum")?.index).toBe(step.minIndex);
    expect(frame.bars.find((bar) => bar.mark === "compare")?.index).toBe(step.scanIndex);
    expect(frame.bars.filter((bar) => bar.mark !== null)).toHaveLength(2);
    return;
  }
  const seat = step.sortedPrefix - 1;
  expect(frame.bars.filter((bar) => bar.mark === "swap").map((bar) => bar.index)).toEqual([
    seat,
    step.minIndex,
  ]);
  expect(frame.bars[seat]?.prefix).toBe(true);
}

describe("selectionSortFrame", () => {
  it("draws the opening array with no highlights", () => {
    const input = Object.freeze([5, 2, 4]);
    const start = selectionSortSteps(input)[0];
    if (!start) throw new Error("missing start");
    const frame = selectionSortFrame(start);

    expect(frame.empty).toBe(false);
    expect(frame.bars).toEqual([
      { index: 0, value: 5, height: 120, prefix: false, boundary: false, mark: null },
      { index: 1, value: 2, height: 24, prefix: false, boundary: false, mark: null },
      { index: 2, value: 4, height: 88, prefix: false, boundary: false, mark: null },
    ]);
    expect(input).toEqual([5, 2, 4]);
  });

  it("marks the current minimum, the scanned value, and both sides of a swap", () => {
    const steps = selectionSortSteps([5, 2, 4]);

    expect(marks(selectionSortFrame(at(steps, "min")).bars)).toEqual(["minimum", null, null]);

    const foundSmaller = at(steps, "compare");
    expect(foundSmaller).toMatchObject({ minIndex: 0, scanIndex: 1, smaller: true });
    expect(marks(selectionSortFrame(foundSmaller).bars)).toEqual(["minimum", "compare", null]);

    const kept = at(steps, "compare", 1);
    expect(kept).toMatchObject({ minIndex: 1, scanIndex: 2, smaller: false });
    expect(marks(selectionSortFrame(kept).bars)).toEqual([null, "minimum", "compare"]);

    const swapped = selectionSortFrame(at(steps, "swap"));
    expect(swapped.bars.map((bar) => bar.value)).toEqual([2, 5, 4]);
    expect(swapped.bars.map((bar) => [bar.prefix, bar.boundary, bar.mark])).toEqual([
      [true, true, "swap"],
      [false, false, "swap"],
      [false, false, null],
    ]);
  });

  it("colors the whole array as the sorted prefix when the sort finishes", () => {
    const done = selectionSortSteps([5, 2, 4]).at(-1);
    if (!done) throw new Error("missing done");
    const frame = selectionSortFrame(done);

    expect(frame.bars.map((bar) => bar.value)).toEqual([2, 4, 5]);
    expect(frame.bars.every((bar) => bar.prefix && !bar.boundary && bar.mark === null)).toBe(true);
  });

  it("grows the prefix of an already sorted array without a swap", () => {
    const steps = selectionSortSteps([1, 2, 3]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);

    const secondPass = at(steps, "min", 1);
    expect(secondPass.sortedPrefix).toBe(1);
    const frame = selectionSortFrame(secondPass);
    expect(frame.bars.map((bar) => [bar.prefix, bar.boundary, bar.mark])).toEqual([
      [true, true, null],
      [false, false, "minimum"],
      [false, false, null],
    ]);
    expect(frame.bars.map((bar) => bar.height)).toEqual([24, 72, 120]);

    for (const step of steps) {
      const drawn = selectionSortFrame(step);
      expect(drawn.bars.some((bar) => bar.mark === "swap")).toBe(false);
    }
  });

  it("keeps the earlier minimum when the scanned value is equal", () => {
    const steps = selectionSortSteps([7, 7]);
    const compared = at(steps, "compare");
    expect(compared).toMatchObject({ minIndex: 0, scanIndex: 1, smaller: false, sortedPrefix: 0 });
    const frame = selectionSortFrame(compared);

    expect(frame.bars.map((bar) => bar.height)).toEqual([
      SELECTION_SORT_FLAT_HEIGHT,
      SELECTION_SORT_FLAT_HEIGHT,
    ]);
    expect(marks(frame.bars)).toEqual(["minimum", "compare"]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);

    const done = steps.at(-1);
    if (!done) throw new Error("missing done");
    expect(selectionSortFrame(done).bars.every((bar) => bar.prefix)).toBe(true);
  });

  it("draws an empty array and a single sorted value", () => {
    const empty = selectionSortSteps([]).at(-1);
    const single = selectionSortSteps([4]).at(-1);
    if (!empty || !single) throw new Error("missing short trace");

    expect(selectionSortFrame(empty)).toEqual({ bars: [], empty: true });
    expect(selectionSortFrame(single)).toEqual({
      empty: false,
      bars: [{ index: 0, value: 4, height: SELECTION_SORT_FLAT_HEIGHT, prefix: true, boundary: false, mark: null }],
    });
  });

  it("scales bars from the lowest value to the highest, including negatives", () => {
    const steps = selectionSortSteps([-2, 4]);
    const start = steps[0];
    if (!start) throw new Error("missing start");
    expect(selectionSortFrame(start).bars.map((bar) => bar.height)).toEqual([24, 120]);
    expect(SELECTION_SORT_MIN_HEIGHT).toBe(24);
    expect(SELECTION_SORT_FLAT_HEIGHT).toBe(72);
    expect(SELECTION_SORT_HEIGHT_SPAN).toBe(96);
  });

  it("does not mutate the step array", () => {
    const values = [4, 1, 4];
    const steps = selectionSortSteps(values);
    const start = steps[0];
    if (!start) throw new Error("missing start");
    const before = [...start.values];
    const frame = selectionSortFrame(start);

    expect(values).toEqual([4, 1, 4]);
    expect([...start.values]).toEqual(before);
    expect(frame.bars.map((bar) => bar.value)).toEqual(before);
    expect(frame.bars).not.toBe(start.values);
  });

  it("frames every step of several arrays", () => {
    const inputs = [
      parseNumberList(DEFAULT_SELECTION_SORT_ARRAY),
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
      [-3, -1, -3, 0],
      [9],
      [],
    ];
    for (const input of inputs) {
      const snapshot = [...input];
      for (const step of selectionSortSteps(input)) expectFrameMatchesStep(step);
      expect(input).toEqual(snapshot);
    }
  });

  it("rejects a step whose indexes do not belong to that action", () => {
    const steps = selectionSortSteps([5, 2, 4]);
    const start = at(steps, "start");
    const minimum = at(steps, "min");
    const compared = at(steps, "compare");
    const swapped = at(steps, "swap");
    const done = at(steps, "done");

    expect(() => selectionSortFrame({ ...start, values: [Number.NaN, 2, 4] })).toThrow(/finite/);
    expect(() => selectionSortFrame({ ...start, values: [Infinity, 2, 4] })).toThrow(/finite/);
    expect(() => selectionSortFrame({ ...start, sortedPrefix: -1 })).toThrow(/prefix/);
    expect(() => selectionSortFrame({ ...start, sortedPrefix: 0.5 })).toThrow(/prefix/);
    expect(() => selectionSortFrame({ ...start, sortedPrefix: 4 })).toThrow(/prefix/);
    expect(() => selectionSortFrame({ ...start, minIndex: 0 })).toThrow(/indexes/);
    expect(() => selectionSortFrame({ ...done, scanIndex: 1, smaller: false })).toThrow(/indexes/);

    expect(() => selectionSortFrame({ ...minimum, minIndex: null })).toThrow(/minimum/);
    expect(() => selectionSortFrame({ ...minimum, minIndex: -1 })).toThrow(/minimum/);
    expect(() => selectionSortFrame({ ...minimum, minIndex: 1.5 })).toThrow(/minimum/);
    expect(() => selectionSortFrame({ ...minimum, minIndex: 3 })).toThrow(/minimum/);
    expect(() => selectionSortFrame({ ...minimum, sortedPrefix: 1, minIndex: 0 })).toThrow(
      /sorted prefix/,
    );
    expect(() => selectionSortFrame({ ...minimum, scanIndex: 1 })).toThrow(/scan/);
    expect(() => selectionSortFrame({ ...minimum, smaller: true })).toThrow(/scan/);

    expect(() => selectionSortFrame({ ...compared, smaller: null })).toThrow(/result/);
    expect(() => selectionSortFrame({ ...compared, scanIndex: 0 })).toThrow(/suffix/);
    expect(() =>
      selectionSortFrame({ ...compared, minIndex: 2, scanIndex: 2, smaller: false }),
    ).toThrow(/itself/);
    expect(() => selectionSortFrame({ ...compared, minIndex: null })).toThrow(/minimum/);

    expect(() => selectionSortFrame({ ...start, action: "swap" })).toThrow(/seats/);
    expect(() => selectionSortFrame({ ...swapped, sortedPrefix: swapped.values.length })).toThrow(
      /seats/,
    );
    expect(() =>
      selectionSortFrame({ ...swapped, minIndex: swapped.sortedPrefix - 1 }),
    ).toThrow(/seats/);
    expect(() => selectionSortFrame({ ...swapped, scanIndex: 2, smaller: false })).toThrow(/scan/);
  });
});

describe("selectionSortBarClasses", () => {
  it("maps the prefix, the boundary, and each mark onto bar classes", () => {
    expect(selectionSortBarClasses({ prefix: false, boundary: false, mark: null })).toEqual([]);
    expect(selectionSortBarClasses({ prefix: true, boundary: false, mark: null })).toEqual([
      "in-prefix",
    ]);
    expect(selectionSortBarClasses({ prefix: false, boundary: false, mark: "minimum" })).toEqual([
      "is-min",
    ]);
    expect(selectionSortBarClasses({ prefix: false, boundary: false, mark: "compare" })).toEqual([
      "is-compare",
    ]);
    expect(selectionSortBarClasses({ prefix: true, boundary: true, mark: "swap" })).toEqual([
      "in-prefix",
      "is-boundary",
      "is-swap",
    ]);
  });

  it("uses those classes for a swap that seats the minimum", () => {
    const swapped = selectionSortFrame(at(selectionSortSteps([5, 2, 4]), "swap"));
    expect(swapped.bars.map((bar) => selectionSortBarClasses(bar))).toEqual([
      ["in-prefix", "is-boundary", "is-swap"],
      ["is-swap"],
      [],
    ]);
  });
});
