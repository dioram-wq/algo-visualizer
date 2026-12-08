/**
 * Multiple-choice check for the binary search tree step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * compare with a node, go left, go right, insert a new leaf, leave a
 * duplicate uninserted, find the value, or report that it is not in the tree.
 * The generator has no separate finish action: the last step of the trace
 * has no question.
 */

import type { BstAction, BstStep } from "./algorithms/bst.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const BST_PREDICT_PROMPT =
  "Will the next step compare with a node, go left, go right, insert a new leaf, leave a duplicate uninserted, find the value, or report that it is not in the tree?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const BST_PREDICT_KINDS = [
  "compare",
  "go-left",
  "go-right",
  "insert",
  "duplicate",
  "found",
  "not-found",
] as const satisfies readonly BstAction[];

export const BST_PREDICT_LABELS: Record<BstAction, string> = {
  start: "Start with an empty tree",
  compare: "Compare the value with a node",
  "go-left": "Go left to an existing child",
  "go-right": "Go right to an existing child",
  insert: "Insert the value as a new leaf",
  duplicate: "Leave the duplicate uninserted",
  found: "Find the value",
  "not-found": "Report that the value is not in the tree",
};

const BST_ACTIONS: readonly BstAction[] = [
  "start",
  "compare",
  "go-left",
  "go-right",
  "insert",
  "duplicate",
  "found",
  "not-found",
];

/**
 * Question about the binary search tree step after `index`.
 * Returns null when that step does not exist.
 */
export function buildBstQuestion(
  steps: readonly BstStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: BST_PREDICT_KINDS,
    labels: BST_PREDICT_LABELS,
    optionCount: BST_PREDICT_KINDS.length,
    prompt: BST_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a binary search tree action, the question offers it,
 * and it is the next step's action.
 */
export function checkBstAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isBstAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isBstAction(optionId: string): optionId is BstAction {
  return (BST_ACTIONS as readonly string[]).includes(optionId);
}
