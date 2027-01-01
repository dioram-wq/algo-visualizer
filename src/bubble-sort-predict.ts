/**
 * Multiple-choice check for the bubble sort step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * compare, swap, seat a pass, stop early, or finish. The last step has no
 * question.
 */

import type { BubbleSortAction, BubbleSortStep } from "./algorithms/bubble-sort.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const BUBBLE_SORT_PREDICT_PROMPT =
  "Will the next step compare, swap, seat a pass, stop early, or finish?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const BUBBLE_SORT_PREDICT_KINDS = [
  "compare",
  "swap",
  "pass",
  "early",
  "done",
] as const satisfies readonly BubbleSortAction[];

export const BUBBLE_SORT_PREDICT_LABELS: Record<BubbleSortAction, string> = {
  start: "Start with the unsorted array",
  compare: "Compare the adjacent pair",
  swap: "Swap the adjacent pair",
  pass: "Seat the largest remaining value after this pass",
  early: "Stop: this pass made no swaps",
  done: "Finish: the array is sorted",
};

const BUBBLE_SORT_ACTIONS: readonly BubbleSortAction[] = [
  "start",
  "compare",
  "swap",
  "pass",
  "early",
  "done",
];

/**
 * Question about the bubble sort step after `index`.
 * Returns null when that step does not exist.
 */
export function buildBubbleSortQuestion(
  steps: readonly BubbleSortStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: BUBBLE_SORT_PREDICT_KINDS,
    labels: BUBBLE_SORT_PREDICT_LABELS,
    optionCount: BUBBLE_SORT_PREDICT_KINDS.length,
    prompt: BUBBLE_SORT_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a bubble sort action, the question offers it,
 * and it is the next step's action.
 */
export function checkBubbleSortAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isBubbleSortAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isBubbleSortAction(optionId: string): optionId is BubbleSortAction {
  return (BUBBLE_SORT_ACTIONS as readonly string[]).includes(optionId);
}
