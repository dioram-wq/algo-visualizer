/**
 * Multiple-choice check for the binary min-heap step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * insert, compare a node with its parent or child, swap, extract the minimum,
 * move the last value to the root, peek, or underflow. A comparison of the
 * two children is the same compare action. The generator has no separate
 * finish action: the last step of the trace has no question.
 */

import type { HeapAction, HeapStep } from "./algorithms/heap.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const HEAP_PREDICT_PROMPT =
  "Will the next step insert, compare a node with its parent or child, swap, extract the minimum, move the last value to the root, peek, or underflow?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const HEAP_PREDICT_KINDS = [
  "insert",
  "compare",
  "swap",
  "extract-min",
  "last-to-root",
  "peek",
  "underflow",
] as const satisfies readonly HeapAction[];

export const HEAP_PREDICT_LABELS: Record<HeapAction, string> = {
  start: "Start with the heap",
  insert: "Insert a value at the end",
  compare: "Compare a node with its parent or child",
  swap: "Swap a node with its parent or child",
  "extract-min": "Extract the minimum from the root",
  "last-to-root": "Move the last value to the root",
  peek: "Peek at the root",
  underflow: "Underflow: the heap is empty",
};

const HEAP_ACTIONS: readonly HeapAction[] = [
  "start",
  "insert",
  "compare",
  "swap",
  "extract-min",
  "last-to-root",
  "peek",
  "underflow",
];

/**
 * Question about the heap step after `index`.
 * Returns null when that step does not exist.
 */
export function buildHeapQuestion(
  steps: readonly HeapStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: HEAP_PREDICT_KINDS,
    labels: HEAP_PREDICT_LABELS,
    optionCount: HEAP_PREDICT_KINDS.length,
    prompt: HEAP_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a heap action, the question offers it,
 * and it is the next step's action.
 */
export function checkHeapAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isHeapAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isHeapAction(optionId: string): optionId is HeapAction {
  return (HEAP_ACTIONS as readonly string[]).includes(optionId);
}
