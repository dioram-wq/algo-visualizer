import { describe, expect, it } from "vitest";
import {
  SELECTION_SORT_CODE,
  selectionSortSteps,
  type SelectionSortStep,
} from "./selection-sort.ts";

function outline(steps: readonly SelectionSortStep[]) {
  return steps.map((step) => ({
    action: step.action,
    values: [...step.values],
    sortedPrefix: step.sortedPrefix,
    minIndex: step.minIndex,
    scanIndex: step.scanIndex,
    smaller: step.smaller,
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

function lineText(step: SelectionSortStep): string {
  if (step.action === "min" && step.minIndex !== null && step.minIndex !== step.sortedPrefix) {
    return "            min <- j";
  }
  const text: Record<SelectionSortStep["action"], string> = {
    start: "for i <- 0 to n - 2",
    min: "    min <- i",
    compare: "        if a[j] < a[min]",
    swap: "    swap a[i] and a[min]",
    done: "the array is sorted",
  };
  return text[step.action];
}

/**
 * Each pass opens with the next unsorted index as the minimum, scans the rest
 * of the array, updates the minimum on a strictly smaller value, and swaps
 * only when that minimum is not already seated. Every arrangement stays a
 * permutation of the input.
 */
function expectSensibleTrace(input: readonly number[], steps: readonly SelectionSortStep[]) {
  expect(steps.length).toBeGreaterThan(0);
  expect(steps[0]?.values).toEqual(input);
  expect(steps[0]?.values).not.toBe(input);
  expect(steps.at(-1)?.action).toBe("done");
  expect(steps.at(-1)?.values).toEqual(sortedCopy(input));
  expect(steps.at(-1)?.sortedPrefix).toBe(input.length);
  expect(steps.at(-1)?.minIndex).toBeNull();
  expect(steps.at(-1)?.scanIndex).toBeNull();
  expect(steps.at(-1)?.smaller).toBeNull();

  if (input.length <= 1) {
    expect(steps).toHaveLength(1);
    expect(steps[0]?.action).toBe("done");
    expect(Object.isFrozen(steps[0]?.values)).toBe(true);
    return;
  }

  expect(steps[0]?.action).toBe("start");
  expect(steps[0]?.sortedPrefix).toBe(0);
  expect(steps[0]?.minIndex).toBeNull();
  expect(steps[0]?.scanIndex).toBeNull();
  expect(steps[0]?.smaller).toBeNull();

  const original = countsOf(input);
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    if (!step) continue;
    expect(countsOf(step.values)).toEqual(original);
    expect(Object.isFrozen(step.values)).toBe(true);
    expect(step.sortedPrefix).toBeGreaterThanOrEqual(0);
    expect(step.sortedPrefix).toBeLessThanOrEqual(input.length);
    expect(SELECTION_SORT_CODE.lines[step.line]).toBe(lineText(step));
    expect(isNonDecreasing(step.values.slice(0, step.sortedPrefix))).toBe(true);

    if (step.action === "start" || step.action === "done") {
      expect(step.minIndex).toBeNull();
      expect(step.scanIndex).toBeNull();
      expect(step.smaller).toBeNull();
      continue;
    }

    expect(step.minIndex).not.toBeNull();
    expect(step.minIndex ?? -1).toBeGreaterThanOrEqual(0);
    expect(step.minIndex ?? input.length).toBeLessThan(input.length);

    if (step.action === "min") {
      expect(step.scanIndex).toBeNull();
      expect(step.smaller).toBeNull();
      expect(step.minIndex ?? -1).toBeGreaterThanOrEqual(step.sortedPrefix);
      if (step.minIndex === step.sortedPrefix) {
        const previousAction = steps[index - 1]?.action;
        expect(
          previousAction === "start" || previousAction === "swap" || previousAction === "compare",
        ).toBe(true);
      } else {
        const previous = steps[index - 1];
        expect(previous?.action).toBe("compare");
        expect(previous?.smaller).toBe(true);
        expect(previous?.scanIndex).toBe(step.minIndex);
        expect(step.values).toBe(previous?.values);
      }
    }

    if (step.action === "compare") {
      expect(step.scanIndex).not.toBeNull();
      expect(step.scanIndex ?? -1).toBeGreaterThan(step.minIndex ?? -1);
      expect(step.scanIndex ?? input.length).toBeLessThan(input.length);
      expect(step.smaller).toBe(
        (step.values[step.scanIndex ?? -1] ?? 0) < (step.values[step.minIndex ?? -1] ?? 0),
      );
      expect(step.values).toBe(steps[index - 1]?.values);
      if (step.smaller) {
        expect(steps[index + 1]?.action).toBe("min");
        expect(steps[index + 1]?.minIndex).toBe(step.scanIndex);
      } else {
        const following = steps[index + 1];
        expect(following?.action === "min" && following.minIndex !== following.sortedPrefix).toBe(
          false,
        );
      }
    }

    if (step.action === "swap") {
      const previous = steps[index - 1];
      const seat = step.sortedPrefix - 1;
      expect(step.scanIndex).toBeNull();
      expect(step.smaller).toBeNull();
      expect(seat).toBeGreaterThanOrEqual(0);
      expect(step.minIndex ?? -1).toBeGreaterThan(seat);
      expect(previous?.action === "compare" || previous?.action === "min").toBe(true);
      expect(previous?.minIndex).toBe(step.minIndex);
      const swapped = previous ? [...previous.values] : [];
      const held = swapped[seat];
      swapped[seat] = swapped[step.minIndex ?? -1] ?? 0;
      swapped[step.minIndex ?? -1] = held ?? 0;
      expect([...step.values]).toEqual(swapped);
      expect(step.values).not.toBe(previous?.values);
      expect(step.values[seat]).toBe(Math.min(...(previous?.values.slice(seat) ?? [])));
    }
  }
}

describe("selectionSortSteps", () => {
  it("records the start, each minimum, each comparison, each swap, and a sorted ending", () => {
    expect(outline(selectionSortSteps([3, 1, 2]))).toEqual([
      {
        action: "start",
        values: [3, 1, 2],
        sortedPrefix: 0,
        minIndex: null,
        scanIndex: null,
        smaller: null,
        line: 0,
        message:
          "Start with 3 values. Each pass selects the smallest remaining value and swaps it into the next open index.",
      },
      {
        action: "min",
        values: [3, 1, 2],
        sortedPrefix: 0,
        minIndex: 0,
        scanIndex: null,
        smaller: null,
        line: 1,
        message: "Index 0 holds 3. Take it as the minimum for this pass.",
      },
      {
        action: "compare",
        values: [3, 1, 2],
        sortedPrefix: 0,
        minIndex: 0,
        scanIndex: 1,
        smaller: true,
        line: 3,
        message:
          "Index 1 holds 1, which is smaller than 3 at index 0. It becomes the new minimum.",
      },
      {
        action: "min",
        values: [3, 1, 2],
        sortedPrefix: 0,
        minIndex: 1,
        scanIndex: null,
        smaller: null,
        line: 4,
        message: "Index 1 holds 1, a new minimum for this pass.",
      },
      {
        action: "compare",
        values: [3, 1, 2],
        sortedPrefix: 0,
        minIndex: 1,
        scanIndex: 2,
        smaller: false,
        line: 3,
        message:
          "Index 2 holds 2, which is greater than 1 at index 1. The minimum stays at index 1.",
      },
      {
        action: "swap",
        values: [1, 3, 2],
        sortedPrefix: 1,
        minIndex: 1,
        scanIndex: null,
        smaller: null,
        line: 5,
        message:
          "Swap indices 0 and 1. 1 is now at index 0, its final position. The sorted prefix covers indices 0 through 0.",
      },
      {
        action: "min",
        values: [1, 3, 2],
        sortedPrefix: 1,
        minIndex: 1,
        scanIndex: null,
        smaller: null,
        line: 1,
        message: "Index 1 holds 3. Take it as the minimum for this pass.",
      },
      {
        action: "compare",
        values: [1, 3, 2],
        sortedPrefix: 1,
        minIndex: 1,
        scanIndex: 2,
        smaller: true,
        line: 3,
        message:
          "Index 2 holds 2, which is smaller than 3 at index 1. It becomes the new minimum.",
      },
      {
        action: "min",
        values: [1, 3, 2],
        sortedPrefix: 1,
        minIndex: 2,
        scanIndex: null,
        smaller: null,
        line: 4,
        message: "Index 2 holds 2, a new minimum for this pass.",
      },
      {
        action: "swap",
        values: [1, 2, 3],
        sortedPrefix: 2,
        minIndex: 2,
        scanIndex: null,
        smaller: null,
        line: 5,
        message:
          "Swap indices 1 and 2. 2 is now at index 1, its final position. The sorted prefix covers indices 0 through 1.",
      },
      {
        action: "done",
        values: [1, 2, 3],
        sortedPrefix: 3,
        minIndex: null,
        scanIndex: null,
        smaller: null,
        line: 6,
        message: "Every pass has seated its minimum. The array is sorted.",
      },
    ]);
  });

  it("reports an empty array in one step", () => {
    expect(outline(selectionSortSteps([]))).toEqual([
      {
        action: "done",
        values: [],
        sortedPrefix: 0,
        minIndex: null,
        scanIndex: null,
        smaller: null,
        line: 6,
        message: "The array is empty, so it is already sorted.",
      },
    ]);
  });

  it("treats a single element as already sorted", () => {
    expect(outline(selectionSortSteps([7]))).toEqual([
      {
        action: "done",
        values: [7],
        sortedPrefix: 1,
        minIndex: null,
        scanIndex: null,
        smaller: null,
        line: 6,
        message: "The only value is already sorted.",
      },
    ]);
  });

  it("does not swap an already sorted array", () => {
    const steps = selectionSortSteps([1, 2, 3, 4]);
    expect(steps.map((step) => step.action)).toEqual([
      "start",
      "min",
      "compare",
      "compare",
      "compare",
      "min",
      "compare",
      "compare",
      "min",
      "compare",
      "done",
    ]);
    expect(steps.some((step) => step.action === "swap")).toBe(false);
    expect(steps.filter((step) => step.action === "min").every((step) => step.minIndex === step.sortedPrefix)).toBe(
      true,
    );
    expect(steps.filter((step) => step.action === "compare").every((step) => step.smaller === false)).toBe(
      true,
    );
    expect(steps.map((step) => step.sortedPrefix)).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 4]);
    expect(steps.at(-1)?.values).toEqual([1, 2, 3, 4]);
    expect(new Set(steps.map((step) => step.values)).size).toBe(1);
    expectSensibleTrace([1, 2, 3, 4], steps);
  });

  it("sorts a reversed array by selecting each minimum", () => {
    const input = [4, 3, 2, 1];
    const steps = selectionSortSteps(input);
    expect(steps.filter((step) => step.action === "swap").map((step) => [...step.values])).toEqual([
      [1, 3, 2, 4],
      [1, 2, 3, 4],
    ]);
    expect(steps.at(-1)?.values).toEqual([1, 2, 3, 4]);
    expect(steps.filter((step) => step.action === "swap")).toHaveLength(2);
    expectSensibleTrace(input, steps);
  });

  it("keeps equal values and leaves the earlier minimum in place", () => {
    const input = [2, 2, 1, 2];
    const steps = selectionSortSteps(input);
    expect(steps.at(-1)?.values).toEqual([1, 2, 2, 2]);
    const ties = steps.filter(
      (step) =>
        step.action === "compare" &&
        step.minIndex !== null &&
        step.scanIndex !== null &&
        step.values[step.minIndex] === step.values[step.scanIndex],
    );
    expect(ties.length).toBeGreaterThan(0);
    expect(ties.every((step) => step.smaller === false)).toBe(true);
    expect(
      ties.every(
        (step) =>
          step.message.includes("equal to") && step.message.includes("The earlier minimum stays."),
      ),
    ).toBe(true);
    expectSensibleTrace(input, steps);
  });

  it("sorts negatives without dropping duplicate values", () => {
    const input = [-1, -5, -1, 0];
    const steps = selectionSortSteps(input);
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
      const steps = selectionSortSteps(input);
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
    const steps = selectionSortSteps(input);
    expect(steps[0]?.values).toEqual([3, 1, 2]);
    expect(steps[0]?.values).not.toBe(input);
    expect(steps[1]?.values).toBe(steps[0]?.values);
    expect(steps[5]?.values).not.toBe(steps[0]?.values);
    expect(steps[5]?.values).toEqual([1, 3, 2]);
    for (const step of steps) {
      expect(() => {
        (step.values as number[])[0] = 9;
      }).toThrow(TypeError);
    }
    expect(input).toEqual([3, 1, 2]);

    const empty: readonly number[] = Object.freeze([]);
    const single: readonly number[] = Object.freeze([4]);
    expect(selectionSortSteps(empty)[0]?.values).not.toBe(empty);
    expect(selectionSortSteps(single)[0]?.values).not.toBe(single);
    expect(empty).toEqual([]);
    expect(single).toEqual([4]);
  });

  it("rejects non-finite input", () => {
    const nanInput = [1, Number.NaN];
    expect(() => selectionSortSteps(nanInput)).toThrow(/finite/);
    expect(nanInput).toEqual([1, Number.NaN]);
    expect(() => selectionSortSteps([Number.POSITIVE_INFINITY])).toThrow(/finite/);
    expect(() => selectionSortSteps([0, Number.NEGATIVE_INFINITY])).toThrow(/finite/);
  });

  it("points start, each minimum, each comparison, each swap, and the finish at their lines", () => {
    const steps = selectionSortSteps([3, 1, 2]);
    const opening = steps.filter((step) => step.action === "min" && step.minIndex === step.sortedPrefix);
    const updated = steps.filter((step) => step.action === "min" && step.minIndex !== step.sortedPrefix);
    expect(opening.length).toBeGreaterThan(0);
    expect(updated.length).toBeGreaterThan(0);
    expect(opening[0]?.line).not.toBe(updated[0]?.line);
    for (const step of steps) {
      expect(SELECTION_SORT_CODE.lines[step.line]).toBe(lineText(step));
    }
  });
});
