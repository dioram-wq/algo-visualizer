import { describe, expect, it } from "vitest";
import { bubbleSortSteps, type BubbleSortStep } from "./algorithms/bubble-sort.ts";
import { parseNumberList } from "./parse-numbers.ts";
import {
  bubbleSortBarClasses,
  bubbleSortFrame,
  BUBBLE_SORT_FLAT_HEIGHT,
  BUBBLE_SORT_HEIGHT_SPAN,
  BUBBLE_SORT_MIN_HEIGHT,
  type BubbleSortBar,
  type BubbleSortMark,
} from "./bubble-sort-layout.ts";
import { DEFAULT_BUBBLE_SORT_ARRAY } from "./bubble-sort-view.ts";

function at(
  steps: readonly BubbleSortStep[],
  action: BubbleSortStep["action"],
  nth = 0,
): BubbleSortStep {
  const found = steps.filter((step) => step.action === action)[nth];
  if (!found) throw new Error(`missing ${action}`);
  return found;
}

function marks(bars: readonly BubbleSortBar[]): (BubbleSortMark | null)[] {
  return bars.map((bar) => bar.mark);
}

function heightOf(value: number, min: number, max: number): number {
  if (min === max) return BUBBLE_SORT_FLAT_HEIGHT;
  const ratio = (value - min) / (max - min);
  return Math.round(BUBBLE_SORT_MIN_HEIGHT + ratio * BUBBLE_SORT_HEIGHT_SPAN);
}

function expectFrameMatchesStep(step: BubbleSortStep): void {
  const frame = bubbleSortFrame(step);
  const values = step.values;
  const min = values.reduce((lowest, value) => Math.min(lowest, value), values[0] ?? 0);
  const max = values.reduce((highest, value) => Math.max(highest, value), values[0] ?? 0);
  const suffixStart = values.length - step.sortedSuffix;

  expect(frame.empty).toBe(values.length === 0);
  expect(frame.bars.map((bar) => bar.value)).toEqual([...values]);
  expect(frame.bars.map((bar) => bar.index)).toEqual(values.map((_, index) => index));
  expect(frame.bars.map((bar) => bar.height)).toEqual(
    values.map((value) => heightOf(value, min, max)),
  );
  expect(frame.bars.filter((bar) => bar.suffix).map((bar) => bar.index)).toEqual(
    values.map((_, index) => index).filter((index) => index >= suffixStart),
  );
  const boundary =
    step.sortedSuffix > 0 && step.sortedSuffix < values.length ? suffixStart - 1 : null;
  expect(frame.bars.filter((bar) => bar.boundary).map((bar) => bar.index)).toEqual(
    boundary === null ? [] : [boundary],
  );

  if (
    step.action === "start" ||
    step.action === "done" ||
    step.action === "pass" ||
    step.action === "early"
  ) {
    expect(frame.bars.every((bar) => bar.mark === null)).toBe(true);
    return;
  }
  expect(frame.bars.filter((bar) => bar.mark !== null).map((bar) => bar.index)).toEqual([
    step.left,
    step.right,
  ]);
  expect(frame.bars.find((bar) => bar.index === step.left)?.mark).toBe(
    step.action === "swap" ? "swap" : "compare",
  );
  expect(frame.bars.find((bar) => bar.index === step.right)?.mark).toBe(
    step.action === "swap" ? "swap" : "compare",
  );
}

describe("bubbleSortFrame", () => {
  it("draws the opening array with no highlights", () => {
    const input = Object.freeze([5, 2, 4]);
    const start = bubbleSortSteps(input)[0];
    if (!start) throw new Error("missing start");
    const frame = bubbleSortFrame(start);

    expect(frame.empty).toBe(false);
    expect(frame.bars).toEqual([
      { index: 0, value: 5, height: 120, suffix: false, boundary: false, mark: null },
      { index: 1, value: 2, height: 24, suffix: false, boundary: false, mark: null },
      { index: 2, value: 4, height: 88, suffix: false, boundary: false, mark: null },
    ]);
    expect(input).toEqual([5, 2, 4]);
  });

  it("marks both compared values and both sides of a swap", () => {
    const steps = bubbleSortSteps([5, 2, 4]);

    const outOfOrder = at(steps, "compare");
    expect(outOfOrder).toMatchObject({ left: 0, right: 1, outOfOrder: true });
    expect(marks(bubbleSortFrame(outOfOrder).bars)).toEqual(["compare", "compare", null]);

    const swapped = bubbleSortFrame(at(steps, "swap"));
    expect(swapped.bars.map((bar) => bar.value)).toEqual([2, 5, 4]);
    expect(marks(swapped.bars)).toEqual(["swap", "swap", null]);

    const kept = at(steps, "compare", 2);
    expect(kept).toMatchObject({ left: 0, right: 1, outOfOrder: false, sortedSuffix: 1 });
    expect(bubbleSortFrame(kept).bars.map((bar) => [bar.suffix, bar.boundary, bar.mark])).toEqual([
      [false, false, "compare"],
      [false, true, "compare"],
      [true, false, null],
    ]);
  });

  it("colors the whole array as the sorted suffix when the sort finishes", () => {
    const done = bubbleSortSteps([5, 2, 4]).at(-1);
    if (!done) throw new Error("missing done");
    const frame = bubbleSortFrame(done);

    expect(frame.bars.map((bar) => bar.value)).toEqual([2, 4, 5]);
    expect(frame.bars.every((bar) => bar.suffix && !bar.boundary && bar.mark === null)).toBe(true);
  });

  it("grows the suffix after a pass that swapped", () => {
    const steps = bubbleSortSteps([5, 2, 4]);
    const seated = at(steps, "pass");
    expect(seated.sortedSuffix).toBe(1);
    const frame = bubbleSortFrame(seated);
    expect(frame.bars.map((bar) => [bar.value, bar.suffix, bar.boundary, bar.mark])).toEqual([
      [2, false, false, null],
      [4, false, true, null],
      [5, true, false, null],
    ]);
  });

  it("stops after a pass with no swaps and colors the whole array", () => {
    const steps = bubbleSortSteps([1, 2, 3]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(steps.some((step) => step.action === "pass")).toBe(false);

    const compared = at(steps, "compare");
    expect(compared).toMatchObject({ left: 0, right: 1, outOfOrder: false, sortedSuffix: 0 });
    expect(marks(bubbleSortFrame(compared).bars)).toEqual(["compare", "compare", null]);

    const early = at(steps, "early");
    const frame = bubbleSortFrame(early);
    expect(frame.bars.every((bar) => bar.suffix && !bar.boundary && bar.mark === null)).toBe(true);

    for (const step of steps) {
      const drawn = bubbleSortFrame(step);
      expect(drawn.bars.some((bar) => bar.mark === "swap")).toBe(false);
    }
  });

  it("keeps equal values in place", () => {
    const steps = bubbleSortSteps([7, 7]);
    const compared = at(steps, "compare");
    expect(compared).toMatchObject({ left: 0, right: 1, outOfOrder: false, sortedSuffix: 0 });
    const frame = bubbleSortFrame(compared);

    expect(frame.bars.map((bar) => bar.height)).toEqual([
      BUBBLE_SORT_FLAT_HEIGHT,
      BUBBLE_SORT_FLAT_HEIGHT,
    ]);
    expect(marks(frame.bars)).toEqual(["compare", "compare"]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);

    const done = steps.at(-1);
    if (!done) throw new Error("missing done");
    expect(bubbleSortFrame(done).bars.every((bar) => bar.suffix)).toBe(true);
  });

  it("draws an empty array and a single sorted value", () => {
    const empty = bubbleSortSteps([]).at(-1);
    const single = bubbleSortSteps([4]).at(-1);
    if (!empty || !single) throw new Error("missing short trace");

    expect(bubbleSortFrame(empty)).toEqual({ bars: [], empty: true });
    expect(bubbleSortFrame(single)).toEqual({
      empty: false,
      bars: [
        {
          index: 0,
          value: 4,
          height: BUBBLE_SORT_FLAT_HEIGHT,
          suffix: true,
          boundary: false,
          mark: null,
        },
      ],
    });
  });

  it("scales bars from the lowest value to the highest, including negatives", () => {
    const steps = bubbleSortSteps([-2, 4]);
    const start = steps[0];
    if (!start) throw new Error("missing start");
    expect(bubbleSortFrame(start).bars.map((bar) => bar.height)).toEqual([24, 120]);
    expect(BUBBLE_SORT_MIN_HEIGHT).toBe(24);
    expect(BUBBLE_SORT_FLAT_HEIGHT).toBe(72);
    expect(BUBBLE_SORT_HEIGHT_SPAN).toBe(96);
  });

  it("does not mutate the step array", () => {
    const values = [4, 1, 4];
    const steps = bubbleSortSteps(values);
    const start = steps[0];
    if (!start) throw new Error("missing start");
    const before = [...start.values];
    const frame = bubbleSortFrame(start);

    expect(values).toEqual([4, 1, 4]);
    expect([...start.values]).toEqual(before);
    expect(frame.bars.map((bar) => bar.value)).toEqual(before);
    expect(frame.bars).not.toBe(start.values);
  });

  it("frames every step of several arrays", () => {
    const inputs = [
      parseNumberList(DEFAULT_BUBBLE_SORT_ARRAY),
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [2, 2, 1, 2],
      [-3, -1, -3, 0],
      [9],
      [],
    ];
    for (const input of inputs) {
      const snapshot = [...input];
      for (const step of bubbleSortSteps(input)) expectFrameMatchesStep(step);
      expect(input).toEqual(snapshot);
    }
  });

  it("rejects a step whose indexes do not belong to that action", () => {
    const steps = bubbleSortSteps([5, 2, 4]);
    const start = at(steps, "start");
    const compared = at(steps, "compare");
    const swapped = at(steps, "swap");
    const seated = at(steps, "pass");
    const early = at(steps, "early");
    const done = at(steps, "done");

    expect(() => bubbleSortFrame({ ...start, values: [Number.NaN, 2, 4] })).toThrow(/finite/);
    expect(() => bubbleSortFrame({ ...start, values: [Infinity, 2, 4] })).toThrow(/finite/);
    expect(() => bubbleSortFrame({ ...start, sortedSuffix: -1 })).toThrow(/suffix/);
    expect(() => bubbleSortFrame({ ...start, sortedSuffix: 0.5 })).toThrow(/suffix/);
    expect(() => bubbleSortFrame({ ...start, sortedSuffix: 4 })).toThrow(/suffix/);
    expect(() => bubbleSortFrame({ ...start, sortedSuffix: 1 })).toThrow(/start/);
    expect(() => bubbleSortFrame({ ...start, left: 0, right: 1, outOfOrder: true })).toThrow(
      /pair/,
    );

    expect(() => bubbleSortFrame({ ...compared, outOfOrder: null })).toThrow(/result/);
    expect(() => bubbleSortFrame({ ...compared, outOfOrder: false })).toThrow(/match/);
    expect(() => bubbleSortFrame({ ...compared, left: null })).toThrow(/left/);
    expect(() => bubbleSortFrame({ ...compared, right: 2 })).toThrow(/adjacent/);
    expect(() => bubbleSortFrame({ ...compared, left: -1 })).toThrow(/left/);
    expect(() => bubbleSortFrame({ ...compared, left: 1.5, right: 2.5 })).toThrow(/left/);
    expect(() =>
      bubbleSortFrame({ ...compared, sortedSuffix: 2, left: 1, right: 2, outOfOrder: false }),
    ).toThrow(/prefix/);

    expect(() => bubbleSortFrame({ ...swapped, outOfOrder: true })).toThrow(/comparison/);
    expect(() => bubbleSortFrame({ ...swapped, right: null })).toThrow(/right/);

    expect(() => bubbleSortFrame({ ...start, action: "pass" })).toThrow(/seats/);
    expect(() => bubbleSortFrame({ ...seated, sortedSuffix: seated.values.length })).toThrow(
      /seats/,
    );
    expect(() => bubbleSortFrame({ ...seated, left: 0, right: 1 })).toThrow(/pair/);

    expect(() => bubbleSortFrame({ ...early, sortedSuffix: 1 })).toThrow(/early/);
    expect(() => bubbleSortFrame({ ...done, sortedSuffix: 1 })).toThrow(/ending/);
    expect(() => bubbleSortFrame({ ...done, left: 0, right: 1, outOfOrder: false })).toThrow(
      /pair/,
    );
  });
});

describe("bubbleSortBarClasses", () => {
  it("maps the suffix, the boundary, and each mark onto bar classes", () => {
    expect(bubbleSortBarClasses({ suffix: false, boundary: false, mark: null })).toEqual([]);
    expect(bubbleSortBarClasses({ suffix: true, boundary: false, mark: null })).toEqual([
      "in-suffix",
    ]);
    expect(bubbleSortBarClasses({ suffix: false, boundary: false, mark: "compare" })).toEqual([
      "is-compare",
    ]);
    expect(bubbleSortBarClasses({ suffix: false, boundary: true, mark: "swap" })).toEqual([
      "is-boundary",
      "is-swap",
    ]);
  });

  it("uses those classes for a swap and for a later comparison beside the suffix", () => {
    const steps = bubbleSortSteps([5, 2, 4]);
    const swapped = bubbleSortFrame(at(steps, "swap"));
    expect(swapped.bars.map((bar) => bubbleSortBarClasses(bar))).toEqual([
      ["is-swap"],
      ["is-swap"],
      [],
    ]);

    const kept = bubbleSortFrame(at(steps, "compare", 2));
    expect(kept.bars.map((bar) => bubbleSortBarClasses(bar))).toEqual([
      ["is-compare"],
      ["is-boundary", "is-compare"],
      ["in-suffix"],
    ]);
  });
});
