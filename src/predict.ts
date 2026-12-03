/**
 * Multiple-choice check for the step a player is about to take.
 * Callers pass a generator's step list, the current index, and the action
 * kinds that algorithm can take. The correct option is the next step's kind.
 * Distractors come from the other kinds. The last step has no question.
 */

export const DEFAULT_PREDICT_PROMPT = "What happens next?";
export const DEFAULT_PREDICT_OPTION_COUNT = 4;

export interface PredictOption {
  readonly id: string;
  readonly label: string;
}

export interface PredictQuestion {
  readonly prompt: string;
  readonly options: readonly PredictOption[];
  /** Id of the option that names the next step's kind. */
  readonly correctId: string;
}

/** Uniform float source. `next` returns a number in [0, 1). */
export interface PredictRandom {
  next(): number;
}

export interface BuildPredictQuestionOptions<T> {
  /** Reads the action kind off one step from the generator. */
  kind(step: T): string;
  /** Kinds this algorithm can take. Distractors are drawn from this list. */
  kinds: readonly string[];
  /** Display text for a kind. A missing kind uses the kind string. */
  labels?: Readonly<Record<string, string>>;
  /** How many options to offer, including the correct one. */
  optionCount?: number;
  /**
   * Shuffles which distractors appear and the option order.
   * Omit it for a stable order: the correct option, then the catalog.
   */
  random?: PredictRandom;
  prompt?: string;
}

/**
 * Question about the step after `index`.
 * Returns null when that step does not exist: an empty list, an index past
 * the end, or an index already on the last step.
 */
export function buildPredictQuestion<T>(
  steps: readonly T[],
  index: number,
  options: BuildPredictQuestionOptions<T>,
): PredictQuestion | null {
  assertIndex(index);
  const optionCount = options.optionCount ?? DEFAULT_PREDICT_OPTION_COUNT;
  assertOptionCount(optionCount);
  if (steps.length === 0 || index >= steps.length - 1) return null;

  const next = steps[index + 1];
  if (next === undefined) {
    throw new RangeError("Predict step list is missing the next step.");
  }
  const correctKind = readKind(options.kind(next));
  const distractors = takeDistractors(
    catalogExcept(options.kinds, correctKind),
    optionCount - 1,
    options.random,
  );
  const offered = orderOptions([correctKind, ...distractors], options.random);
  const labels = options.labels;

  return Object.freeze({
    prompt: options.prompt ?? DEFAULT_PREDICT_PROMPT,
    correctId: correctKind,
    options: Object.freeze(
      offered.map((kind) =>
        Object.freeze({
          id: kind,
          label: labels?.[kind] ?? kind,
        }),
      ),
    ),
  });
}

/** True when `optionId` is one of the question's options and it is the correct one. */
export function checkPredictAnswer(question: PredictQuestion, optionId: string): boolean {
  return (
    optionId === question.correctId && question.options.some((option) => option.id === optionId)
  );
}

/**
 * Mulberry32. The same seed returns the same sequence of floats in [0, 1).
 */
export function createPredictRandom(seed: number): PredictRandom {
  if (!Number.isFinite(seed)) {
    throw new RangeError("Predict seed must be a finite number.");
  }
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

function assertIndex(index: number): void {
  if (!Number.isInteger(index) || index < 0) {
    throw new RangeError("Predict index must be a non-negative integer.");
  }
}

function assertOptionCount(optionCount: number): void {
  if (!Number.isInteger(optionCount) || optionCount < 1) {
    throw new RangeError("Predict optionCount must be an integer of at least 1.");
  }
}

function readKind(kind: string): string {
  if (typeof kind !== "string" || kind.length === 0) {
    throw new RangeError("A predict step kind must be a non-empty string.");
  }
  return kind;
}

/** Catalog order, without the correct kind and without duplicate entries. */
function catalogExcept(kinds: readonly string[], correctKind: string): string[] {
  const seen = new Set<string>();
  const distractors: string[] = [];
  for (const kind of kinds) {
    if (typeof kind !== "string" || kind.length === 0) {
      throw new RangeError("Predict kinds must be non-empty strings.");
    }
    if (kind === correctKind || seen.has(kind)) continue;
    seen.add(kind);
    distractors.push(kind);
  }
  return distractors;
}

function takeDistractors(
  distractors: readonly string[],
  count: number,
  random: PredictRandom | undefined,
): string[] {
  const ordered = random ? shuffle(distractors, random) : distractors;
  return ordered.slice(0, count);
}

function orderOptions(kinds: readonly string[], random: PredictRandom | undefined): string[] {
  return random ? shuffle(kinds, random) : kinds.slice();
}

function shuffle<T>(items: readonly T[], random: PredictRandom): T[] {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = randomBelow(random, index + 1);
    const current = copy[index];
    const swapped = copy[swapIndex];
    if (current === undefined || swapped === undefined) {
      throw new RangeError("Predict shuffle index fell outside the list.");
    }
    copy[index] = swapped;
    copy[swapIndex] = current;
  }
  return copy;
}

function randomBelow(random: PredictRandom, limit: number): number {
  const value = random.next();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError("Predict random must return a finite number in [0, 1).");
  }
  return Math.floor(value * limit);
}
