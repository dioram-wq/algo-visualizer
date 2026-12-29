/**
 * Multiple-choice check for the selection sort step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * record a minimum, compare, swap, or finish. The last step has no question.
 */

import type { SelectionSortAction, SelectionSortStep } from "./algorithms/selection-sort.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const SELECTION_SORT_PREDICT_PROMPT =
  "Will the next step record a minimum, compare, swap, or finish?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const SELECTION_SORT_PREDICT_KINDS = [
  "min",
  "compare",
  "swap",
  "done",
] as const satisfies readonly SelectionSortAction[];

export const SELECTION_SORT_PREDICT_LABELS: Record<SelectionSortAction, string> = {
  start: "Start with the unsorted array",
  min: "Record this index as the current minimum",
  compare: "Compare the scanned value with the current minimum",
  swap: "Swap the minimum into this pass's index",
  done: "Finish: the array is sorted",
};

const SELECTION_SORT_ACTIONS: readonly SelectionSortAction[] = [
  "start",
  "min",
  "compare",
  "swap",
  "done",
];

/**
 * Question about the selection sort step after `index`.
 * Returns null when that step does not exist.
 */
export function buildSelectionSortQuestion(
  steps: readonly SelectionSortStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: SELECTION_SORT_PREDICT_KINDS,
    labels: SELECTION_SORT_PREDICT_LABELS,
    optionCount: SELECTION_SORT_PREDICT_KINDS.length,
    prompt: SELECTION_SORT_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a selection sort action, the question offers it,
 * and it is the next step's action.
 */
export function checkSelectionSortAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isSelectionSortAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isSelectionSortAction(optionId: string): optionId is SelectionSortAction {
  return (SELECTION_SORT_ACTIONS as readonly string[]).includes(optionId);
}
