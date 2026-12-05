/**
 * Multiple-choice check for the quicksort step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * choose a pivot, compare against it, swap, place the pivot, or finish.
 * The last step has no question.
 */

import type { QuickSortAction, QuickSortStep } from "./algorithms/quicksort.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const QUICKSORT_PREDICT_PROMPT =
  "Will the next step choose a pivot, compare against it, swap, place the pivot, or finish?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const QUICKSORT_PREDICT_KINDS = [
  "pivot",
  "compare",
  "swap",
  "place",
  "done",
] as const satisfies readonly QuickSortAction[];

export const QUICKSORT_PREDICT_LABELS: Record<QuickSortAction, string> = {
  start: "Start with the unsorted array",
  pivot: "Choose the last value of the active range as the pivot",
  compare: "Compare a value against the pivot",
  swap: "Swap two values",
  place: "Place the pivot in its final position",
  done: "Finish: the array is sorted",
};

const QUICKSORT_ACTIONS: readonly QuickSortAction[] = [
  "start",
  "pivot",
  "compare",
  "swap",
  "place",
  "done",
];

/**
 * Question about the quicksort step after `index`.
 * Returns null when that step does not exist.
 */
export function buildQuickSortQuestion(
  steps: readonly QuickSortStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: QUICKSORT_PREDICT_KINDS,
    labels: QUICKSORT_PREDICT_LABELS,
    optionCount: QUICKSORT_PREDICT_KINDS.length,
    prompt: QUICKSORT_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a quicksort action, the question offers it,
 * and it is the next step's action.
 */
export function checkQuickSortAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isQuickSortAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isQuickSortAction(optionId: string): optionId is QuickSortAction {
  return (QUICKSORT_ACTIONS as readonly string[]).includes(optionId);
}
