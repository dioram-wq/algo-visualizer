/**
 * Running tally for a predict-next-step check.
 * Each answered step counts once. Answering that step again replaces the
 * earlier result. Callers reset the list when the trace is run again and
 * when the check is turned off.
 */

export interface PredictAttempt {
  /** Index of the step the question was asked from, before the player advanced. */
  readonly index: number;
  readonly correct: boolean;
}

const EMPTY_ATTEMPTS: readonly PredictAttempt[] = Object.freeze([]);

/** No answers yet. */
export function emptyPredictAttempts(): readonly PredictAttempt[] {
  return EMPTY_ATTEMPTS;
}

/**
 * Record the result for `index`.
 * A previous result for the same index is dropped, and the new one is last.
 */
export function recordPredictAttempt(
  attempts: readonly PredictAttempt[],
  index: number,
  correct: boolean,
): readonly PredictAttempt[] {
  const list = readAttempts(attempts);
  assertIndex(index);
  if (typeof correct !== "boolean") {
    throw new RangeError("Predict attempt result must be a boolean.");
  }
  const kept = list.filter((attempt) => attempt.index !== index);
  kept.push(Object.freeze({ index, correct }));
  return Object.freeze(kept);
}

/** Label for the panel, such as "Score: 2 of 5". An empty list is "Score: 0 of 0". */
export function formatPredictScore(attempts: readonly PredictAttempt[]): string {
  const list = readAttempts(attempts);
  let correct = 0;
  for (const attempt of list) {
    if (attempt.correct) correct += 1;
  }
  return `Score: ${correct} of ${list.length}`;
}

function assertIndex(index: number): void {
  if (!Number.isInteger(index) || index < 0) {
    throw new RangeError("Predict attempt index must be a non-negative integer.");
  }
}

function readAttempts(attempts: readonly PredictAttempt[]): PredictAttempt[] {
  if (!Array.isArray(attempts)) {
    throw new RangeError("Predict attempts must be a list.");
  }
  const seen = new Set<number>();
  const list: PredictAttempt[] = [];
  for (const attempt of attempts) {
    if (!isPredictAttempt(attempt)) {
      throw new RangeError(
        "A predict attempt must have a non-negative integer index and a boolean result.",
      );
    }
    if (seen.has(attempt.index)) {
      throw new RangeError("Predict attempts must count each step once.");
    }
    seen.add(attempt.index);
    list.push(attempt);
  }
  return list;
}

function isPredictAttempt(value: unknown): value is PredictAttempt {
  if (value === null || typeof value !== "object") return false;
  const attempt = value as PredictAttempt;
  return Number.isInteger(attempt.index) && attempt.index >= 0 && typeof attempt.correct === "boolean";
}
