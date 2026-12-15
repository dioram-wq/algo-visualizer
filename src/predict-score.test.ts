import { describe, expect, it } from "vitest";
import {
  emptyPredictAttempts,
  formatPredictScore,
  recordPredictAttempt,
  type PredictAttempt,
} from "./predict-score.ts";

describe("predict score", () => {
  it("starts at zero and counts each answered step once", () => {
    expect(formatPredictScore(emptyPredictAttempts())).toBe("Score: 0 of 0");

    const first = recordPredictAttempt(emptyPredictAttempts(), 0, true);
    const second = recordPredictAttempt(first, 2, false);
    expect(second).toEqual([
      { index: 0, correct: true },
      { index: 2, correct: false },
    ]);
    expect(formatPredictScore(second)).toBe("Score: 1 of 2");
    expect(Object.isFrozen(second)).toBe(true);
    expect(Object.isFrozen(second[0])).toBe(true);
  });

  it("replaces the earlier result when the same step is answered again", () => {
    const answered = recordPredictAttempt(
      recordPredictAttempt(emptyPredictAttempts(), 0, false),
      1,
      true,
    );
    const replaced = recordPredictAttempt(answered, 0, true);
    expect(replaced).toEqual([
      { index: 1, correct: true },
      { index: 0, correct: true },
    ]);
    expect(formatPredictScore(replaced)).toBe("Score: 2 of 2");
    expect(formatPredictScore(answered)).toBe("Score: 1 of 2");
  });

  it("rejects an index, a result, or a list that cannot be a tally", () => {
    expect(() => recordPredictAttempt(emptyPredictAttempts(), -1, true)).toThrow(RangeError);
    expect(() => recordPredictAttempt(emptyPredictAttempts(), 0.5, true)).toThrow(RangeError);
    expect(() => recordPredictAttempt(emptyPredictAttempts(), 0, "yes" as unknown as boolean)).toThrow(
      RangeError,
    );
    const duplicate: PredictAttempt[] = [
      { index: 1, correct: true },
      { index: 1, correct: false },
    ];
    expect(() => formatPredictScore(duplicate)).toThrow(RangeError);
    expect(() => recordPredictAttempt(duplicate, 2, true)).toThrow(RangeError);
    expect(() => formatPredictScore("none" as unknown as readonly PredictAttempt[])).toThrow(RangeError);
    expect(() =>
      formatPredictScore([{ index: -1, correct: true }] as readonly PredictAttempt[]),
    ).toThrow(RangeError);
  });
});
