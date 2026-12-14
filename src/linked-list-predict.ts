/**
 * Multiple-choice check for the linked list step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * insert at the head, insert at the tail, find a value, delete a value, or
 * miss. A search miss and a delete miss are the same not-found action. The
 * generator has no separate finish action: the last step of the trace has
 * no question.
 */

import type { LinkedListAction, LinkedListStep } from "./algorithms/linked-list.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const LINKED_LIST_PREDICT_PROMPT =
  "Will the next step insert at the head, insert at the tail, find a value, delete a value, or miss?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const LINKED_LIST_PREDICT_KINDS = [
  "insert-head",
  "insert-tail",
  "search",
  "delete",
  "not-found",
] as const satisfies readonly LinkedListAction[];

export const LINKED_LIST_PREDICT_LABELS: Record<LinkedListAction, string> = {
  start: "Start with the list",
  "insert-head": "Insert a value at the head",
  "insert-tail": "Insert a value at the tail",
  search: "Find the value",
  delete: "Delete the first match",
  "not-found": "Miss: the value is not in the list",
};

const LINKED_LIST_ACTIONS: readonly LinkedListAction[] = [
  "start",
  "insert-head",
  "insert-tail",
  "search",
  "delete",
  "not-found",
];

/**
 * Question about the linked list step after `index`.
 * Returns null when that step does not exist.
 */
export function buildLinkedListQuestion(
  steps: readonly LinkedListStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: LINKED_LIST_PREDICT_KINDS,
    labels: LINKED_LIST_PREDICT_LABELS,
    optionCount: LINKED_LIST_PREDICT_KINDS.length,
    prompt: LINKED_LIST_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a linked list action, the question offers it,
 * and it is the next step's action.
 */
export function checkLinkedListAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isLinkedListAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isLinkedListAction(optionId: string): optionId is LinkedListAction {
  return (LINKED_LIST_ACTIONS as readonly string[]).includes(optionId);
}
