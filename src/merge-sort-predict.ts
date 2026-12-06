/**
 * Multiple-choice check for the merge sort step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * split, compare, write, or finish. The last step has no question.
 */

import type { MergeSortAction, MergeSortStep } from "./algorithms/merge-sort.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const MERGE_SORT_PREDICT_PROMPT = "Will the next step split, compare, write, or finish?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const MERGE_SORT_PREDICT_KINDS = [
  "split",
  "compare",
  "write",
  "done",
] as const satisfies readonly MergeSortAction[];

export const MERGE_SORT_PREDICT_LABELS: Record<MergeSortAction, string> = {
  start: "Start with the unsorted array",
  split: "Split the active range at its midpoint",
  compare: "Compare the fronts of the two sorted halves",
  write: "Write the next merged value back",
  done: "Finish: the array is sorted",
};

const MERGE_SORT_ACTIONS: readonly MergeSortAction[] = [
  "start",
  "split",
  "compare",
  "write",
  "done",
];

/**
 * Question about the merge sort step after `index`.
 * Returns null when that step does not exist.
 */
export function buildMergeSortQuestion(
  steps: readonly MergeSortStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: MERGE_SORT_PREDICT_KINDS,
    labels: MERGE_SORT_PREDICT_LABELS,
    optionCount: MERGE_SORT_PREDICT_KINDS.length,
    prompt: MERGE_SORT_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a merge sort action, the question offers it,
 * and it is the next step's action.
 */
export function checkMergeSortAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isMergeSortAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isMergeSortAction(optionId: string): optionId is MergeSortAction {
  return (MERGE_SORT_ACTIONS as readonly string[]).includes(optionId);
}
