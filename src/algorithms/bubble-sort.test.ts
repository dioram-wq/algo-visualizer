import { describe, expect, it } from "vitest";
import { BUBBLE_SORT_CODE, bubbleSortSteps, type BubbleSortStep } from "./bubble-sort.ts";

function outline(steps: readonly BubbleSortStep[]) {
  return steps.map((step) => ({
    action: step.action,
    values: [...step.values],
    sortedSuffix: step.sortedSuffix,
    left: step.left,
    right: step.right,
    outOfOrder: step.outOfOrder,
    line: step.line,
    message: step.message,
  }));
}

function sortedCopy(values: readonly number[]): number[] {
  return values.slice().sort((left, right) => left - right);
}

function isNonDecreasing(values: readonly number[]): boolean {
  for (let index = 1; index < values.length; index += 1) {
    const previous = values[index - 1];
    const current = values[index];
    if (previous === undefined || current === undefined || current < previous) return false;
  }
  return true;
}

function countsOf(values: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

function lineText(step: BubbleSortStep): string {
  const text: Record<BubbleSortStep["action"], string> = {
    start: "for i <- 0 to n - 2",
    compare: "        if a[j] > a[j + 1]",
    swap: "            swap a[j] and a[j + 1]",
    early: "    if not swapped then the array is sorted",
    pass: "    the value at n - i - 1 is in its final place",
    done: "the array is sorted",
  };
  return text[step.action];
}

/**
 * Each pass compares adjacent pairs in the unsorted prefix and swaps a
 * strictly greater left value. A pass that swapped seats the last unsorted
 * index. A pass with no swaps ends the sort. Every arrangement stays a
 * permutation of the input.
 */
function expectSensibleTrace(input: readonly number[], steps: readonly BubbleSortStep[]) {
  expect(steps.length).toBeGreaterThan(0);
  expect(steps[0]?.values).toEqual(input);
  expect(steps[0]?.values).not.toBe(input);
  expect(steps.at(-1)?.action).toBe("done");
  expect(steps.at(-1)?.values).toEqual(sortedCopy(input));
  expect(steps.at(-1)?.sortedSuffix).toBe(input.length);
  expect(steps.at(-1)?.left).toBeNull();
  expect(steps.at(-1)?.right).toBeNull();
  expect(steps.at(-1)?.outOfOrder).toBeNull();

  if (input.length <= 1) {
    expect(steps).toHaveLength(1);
    expect(steps[0]?.action).toBe("done");
    expect(Object.isFrozen(steps[0]?.values)).toBe(true);
    return;
  }

  expect(steps[0]?.action).toBe("start");
  expect(steps[0]?.sortedSuffix).toBe(0);
  expect(steps[0]?.left).toBeNull();
  expect(steps[0]?.right).toBeNull();
  expect(steps[0]?.outOfOrder).toBeNull();

  const original = countsOf(input);
  let previousSuffix = 0;
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    if (!step) continue;
    expect(countsOf(step.values)).toEqual(original);
    expect(Object.isFrozen(step.values)).toBe(true);
    expect(step.sortedSuffix).toBeGreaterThanOrEqual(0);
    expect(step.sortedSuffix).toBeLessThanOrEqual(input.length);
    expect(step.sortedSuffix).toBeGreaterThanOrEqual(previousSuffix);
    expect(BUBBLE_SORT_CODE.lines[step.line]).toBe(lineText(step));
    expect(isNonDecreasing(step.values.slice(input.length - step.sortedSuffix))).toBe(true);

    if (step.action === "start" || step.action === "done" || step.action === "pass" || step.action === "early") {
      expect(step.left).toBeNull();
      expect(step.right).toBeNull();
      expect(step.outOfOrder).toBeNull();
    }

    if (step.action === "compare" || step.action === "swap") {
      expect(step.right).toBe((step.left ?? -1) + 1);
      expect(step.left ?? -1).toBeGreaterThanOrEqual(0);
      expect(step.right ?? input.length).toBeLessThan(input.length - step.sortedSuffix);
    }

    if (step.action === "compare") {
      expect(step.outOfOrder).toBe(
        (step.values[step.left ?? -1] ?? 0) > (step.values[step.right ?? -1] ?? 0),
      );
      expect(step.values).toBe(steps[index - 1]?.values);
      if (step.outOfOrder) {
        expect(steps[index + 1]?.action).toBe("swap");
        expect(steps[index + 1]?.left).toBe(step.left);
        expect(steps[index + 1]?.right).toBe(step.right);
      } else {
        expect(steps[index + 1]?.action).not.toBe("swap");
      }
    }

    if (step.action === "swap") {
      const previous = steps[index - 1];
      expect(previous?.action).toBe("compare");
      expect(previous?.outOfOrder).toBe(true);
      expect(step.outOfOrder).toBeNull();
      const swapped = previous ? [...previous.values] : [];
      const left = step.left ?? 0;
      const right = step.right ?? 0;
      const held = swapped[left];
      swapped[left] = swapped[right] ?? 0;
      swapped[right] = held ?? 0;
      expect([...step.values]).toEqual(swapped);
      expect(step.values).not.toBe(previous?.values);
    }

    if (step.action === "pass") {
      expect(step.sortedSuffix).toBe(previousSuffix + 1);
      const seat = input.length - step.sortedSuffix;
      const unsorted = step.values.slice(0, seat + 1);
      expect(step.values[seat]).toBe(Math.max(...unsorted));
      expect(step.values).toBe(steps[index - 1]?.values);
    }

    if (step.action === "early") {
      expect(step.sortedSuffix).toBe(input.length);
      expect(isNonDecreasing(step.values)).toBe(true);
      expect(steps[index + 1]?.action).toBe("done");
      expect(step.values).toBe(steps[index - 1]?.values);
    }

    previousSuffix = step.sortedSuffix;
  }
}

describe("bubbleSortSteps", () => {
  it("records the start, each comparison, each swap, the pass end, an early exit, and a sorted ending", () => {
    expect(outline(bubbleSortSteps([3, 1, 2]))).toEqual([
      {
        action: "start",
        values: [3, 1, 2],
        sortedSuffix: 0,
        left: null,
        right: null,
        outOfOrder: null,
        line: 0,
        message:
          "Start with 3 values. Each pass bubbles the largest remaining value to the end of the unsorted range.",
      },
      {
        action: "compare",
        values: [3, 1, 2],
        sortedSuffix: 0,
        left: 0,
        right: 1,
        outOfOrder: true,
        line: 3,
        message:
          "Index 0 holds 3, which is greater than 1 at index 1. Swap them so the larger value moves right.",
      },
      {
        action: "swap",
        values: [1, 3, 2],
        sortedSuffix: 0,
        left: 0,
        right: 1,
        outOfOrder: null,
        line: 4,
        message: "Swap indices 0 and 1. 3 moves right to index 1.",
      },
      {
        action: "compare",
        values: [1, 3, 2],
        sortedSuffix: 0,
        left: 1,
        right: 2,
        outOfOrder: true,
        line: 3,
        message:
          "Index 1 holds 3, which is greater than 2 at index 2. Swap them so the larger value moves right.",
      },
      {
        action: "swap",
        values: [1, 2, 3],
        sortedSuffix: 0,
        left: 1,
        right: 2,
        outOfOrder: null,
        line: 4,
        message: "Swap indices 1 and 2. 3 moves right to index 2.",
      },
      {
        action: "pass",
        values: [1, 2, 3],
        sortedSuffix: 1,
        left: null,
        right: null,
        outOfOrder: null,
        line: 7,
        message:
          "This pass swapped at least once. Index 2 now holds 3, its final position. The sorted suffix covers indices 2 through 2.",
      },
      {
        action: "compare",
        values: [1, 2, 3],
        sortedSuffix: 1,
        left: 0,
        right: 1,
        outOfOrder: false,
        line: 3,
        message: "Index 0 holds 1, which is less than 2 at index 1. Leave them in place.",
      },
      {
        action: "early",
        values: [1, 2, 3],
        sortedSuffix: 3,
        left: null,
        right: null,
        outOfOrder: null,
        line: 6,
        message:
          "This pass made no swaps. The remaining values are already in order, so the array is sorted.",
      },
      {
        action: "done",
        values: [1, 2, 3],
        sortedSuffix: 3,
        left: null,
        right: null,
        outOfOrder: null,
        line: 8,
        message: "Every pass has seated its largest remaining value. The array is sorted.",
      },
    ]);
  });

  it("reports an empty array in one step", () => {
    expect(outline(bubbleSortSteps([]))).toEqual([
      {
        action: "done",
        values: [],
        sortedSuffix: 0,
        left: null,
        right: null,
        outOfOrder: null,
        line: 8,
        message: "The array is empty, so it is already sorted.",
      },
    ]);
  });

  it("treats a single element as already sorted", () => {
    expect(outline(bubbleSortSteps([7]))).toEqual([
      {
        action: "done",
        values: [7],
        sortedSuffix: 1,
        left: null,
        right: null,
        outOfOrder: null,
        line: 8,
        message: "The only value is already sorted.",
      },
    ]);
  });

  it("stops after the first pass when the array is already sorted", () => {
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
    expect(steps.filter((step) => step.action === "compare").every((step) => step.outOfOrder === false)).toBe(
      true,
    );
    expect(steps.map((step) => step.sortedSuffix)).toEqual([0, 0, 0, 0, 4, 4]);
    expect(steps.at(-1)?.values).toEqual([1, 2, 3, 4]);
    expect(new Set(steps.map((step) => step.values)).size).toBe(1);
    expectSensibleTrace([1, 2, 3, 4], steps);
  });

  it("sorts a reversed array by bubbling each largest remaining value", () => {
    const input = [4, 3, 2, 1];
    const steps = bubbleSortSteps(input);
    expect(steps.filter((step) => step.action === "swap").map((step) => [...step.values])).toEqual([
      [3, 4, 2, 1],
      [3, 2, 4, 1],
      [3, 2, 1, 4],
      [2, 3, 1, 4],
      [2, 1, 3, 4],
      [1, 2, 3, 4],
    ]);
    expect(steps.at(-1)?.values).toEqual([1, 2, 3, 4]);
    expect(steps.filter((step) => step.action === "swap")).toHaveLength(6);
    expect(steps.filter((step) => step.action === "pass").map((step) => step.sortedSuffix)).toEqual([
      1, 2, 3,
    ]);
    expect(steps.some((step) => step.action === "early")).toBe(false);
    expectSensibleTrace(input, steps);
  });

  it("keeps equal values in place until a smaller one passes them", () => {
    const input = [2, 2, 1, 2];
    const steps = bubbleSortSteps(input);
    expect(steps.at(-1)?.values).toEqual([1, 2, 2, 2]);
    const ties = steps.filter(
      (step) =>
        step.action === "compare" &&
        step.left !== null &&
        step.right !== null &&
        step.values[step.left] === step.values[step.right],
    );
    expect(ties.length).toBeGreaterThan(0);
    expect(ties.every((step) => step.outOfOrder === false)).toBe(true);
    expect(
      ties.every(
        (step) => step.message.includes("equal to") && step.message.includes("Leave them in place."),
      ),
    ).toBe(true);
    for (let index = 1; index < steps.length; index += 1) {
      const step = steps[index];
      const previous = steps[index - 1];
      if (step?.action !== "swap" || !previous) continue;
      const left = previous.values[step.left ?? -1];
      const right = previous.values[step.right ?? -1];
      expect(left).toBeGreaterThan(right ?? Number.NaN);
    }
    expectSensibleTrace(input, steps);
  });

  it("sorts negatives without dropping duplicate values", () => {
    const input = [-1, -5, -1, 0];
    const steps = bubbleSortSteps(input);
    expect(steps.at(-1)?.values).toEqual([-5, -1, -1, 0]);
    expect(steps.at(-1)?.action).toBe("done");
    expectSensibleTrace(input, steps);
  });

  it("ends on a sorted copy that matches Array.prototype.sort", () => {
    const samples = [
      [],
      [4],
      [1, 2, 3],
      [4, 3, 2, 1],
      [2, 2, 2],
      [2, 2, 1, 2],
      [5, 2, 4, 6, 1, 3],
      [0, -2, -2, 4, 1],
      [-5, -1, -1, 0],
      [1.5, -0.5, 1.5],
      [3, 1, 2],
    ];
    let seed = 17;
    for (let length = 0; length <= 8; length += 1) {
      samples.push(
        Array.from({ length }, () => {
          seed = (seed * 17 + 3) % 100;
          return (seed % 11) - 5;
        }),
      );
    }

    for (const input of samples) {
      const steps = bubbleSortSteps(input);
      const finished = steps.at(-1);
      expect(finished?.action).toBe("done");
      expect(finished?.values).toEqual(sortedCopy(input));
      expect(finished?.values).not.toBe(input);
      expect(isNonDecreasing(finished?.values ?? [])).toBe(true);
      expectSensibleTrace(input, steps);
    }
  });

  it("copies the array and does not mutate the caller", () => {
    const input = Object.freeze([3, 1, 2]);
    const steps = bubbleSortSteps(input);
    expect(steps[0]?.values).toEqual([3, 1, 2]);
    expect(steps[0]?.values).not.toBe(input);
    expect(steps[1]?.values).toBe(steps[0]?.values);
    expect(steps[2]?.values).not.toBe(steps[0]?.values);
    expect(steps[2]?.values).toEqual([1, 3, 2]);
    for (const step of steps) {
      expect(() => {
        (step.values as number[])[0] = 9;
      }).toThrow(TypeError);
    }
    expect(input).toEqual([3, 1, 2]);

    const empty: readonly number[] = Object.freeze([]);
    const single: readonly number[] = Object.freeze([4]);
    expect(bubbleSortSteps(empty)[0]?.values).not.toBe(empty);
    expect(bubbleSortSteps(single)[0]?.values).not.toBe(single);
    expect(empty).toEqual([]);
    expect(single).toEqual([4]);
  });

  it("rejects non-finite input", () => {
    const nanInput = [1, Number.NaN];
    expect(() => bubbleSortSteps(nanInput)).toThrow(/finite/);
    expect(nanInput).toEqual([1, Number.NaN]);
    expect(() => bubbleSortSteps([Number.POSITIVE_INFINITY])).toThrow(/finite/);
    expect(() => bubbleSortSteps([0, Number.NEGATIVE_INFINITY])).toThrow(/finite/);
  });

  it("points start, each comparison, each swap, each pass, an early exit, and the finish at their lines", () => {
    const steps = bubbleSortSteps([3, 1, 2]);
    expect(steps.some((step) => step.action === "pass")).toBe(true);
    expect(steps.some((step) => step.action === "early")).toBe(true);
    for (const step of steps) {
      expect(BUBBLE_SORT_CODE.lines[step.line]).toBe(lineText(step));
    }
  });
});
