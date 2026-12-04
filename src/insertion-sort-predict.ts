/**
 * Multiple-choice check for the insertion sort step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * compare, swap, or finish. The last step has no question.
 */

import type { InsertionSortAction, InsertionSortStep } from "./algorithms/insertion-sort.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const INSERTION_SORT_PREDICT_PROMPT = "Will the next step compare, swap, or finish?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const INSERTION_SORT_PREDICT_KINDS = [
  "compare",
  "swap",
  "done",
] as const satisfies readonly InsertionSortAction[];

export const INSERTION_SORT_PREDICT_LABELS: Record<InsertionSortAction, string> = {
  start: "Start a sorted prefix of one element",
  compare: "Compare this value with the one before it",
  swap: "Swap the out-of-order pair",
  done: "Finish: the array is sorted",
};

const INSERTION_SORT_ACTIONS: readonly InsertionSortAction[] = [
  "start",
  "compare",
  "swap",
  "done",
];

/**
 * Question about the insertion sort step after `index`.
 * Returns null when that step does not exist.
 */
export function buildInsertionSortQuestion(
  steps: readonly InsertionSortStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: INSERTION_SORT_PREDICT_KINDS,
    labels: INSERTION_SORT_PREDICT_LABELS,
    optionCount: INSERTION_SORT_PREDICT_KINDS.length,
    prompt: INSERTION_SORT_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is an insertion sort action, the question offers it,
 * and it is the next step's action.
 */
export function checkInsertionSortAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isInsertionSortAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isInsertionSortAction(optionId: string): optionId is InsertionSortAction {
  return (INSERTION_SORT_ACTIONS as readonly string[]).includes(optionId);
}
