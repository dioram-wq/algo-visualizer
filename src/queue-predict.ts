/**
 * Multiple-choice check for the queue step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * enqueue, dequeue, peek, or underflow. An empty dequeue and an empty peek
 * are the same underflow action. The generator has no separate finish
 * action: the last step of the trace has no question.
 */

import type { QueueAction, QueueStep } from "./algorithms/queue.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const QUEUE_PREDICT_PROMPT = "Will the next step enqueue, dequeue, peek, or underflow?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const QUEUE_PREDICT_KINDS = [
  "enqueue",
  "dequeue",
  "peek",
  "underflow",
] as const satisfies readonly QueueAction[];

export const QUEUE_PREDICT_LABELS: Record<QueueAction, string> = {
  start: "Start with the queue",
  enqueue: "Enqueue a value at the back",
  dequeue: "Dequeue the front value",
  peek: "Peek at the front value",
  underflow: "Underflow: the queue is empty",
};

const QUEUE_ACTIONS: readonly QueueAction[] = ["start", "enqueue", "dequeue", "peek", "underflow"];

/**
 * Question about the queue step after `index`.
 * Returns null when that step does not exist.
 */
export function buildQueueQuestion(
  steps: readonly QueueStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: QUEUE_PREDICT_KINDS,
    labels: QUEUE_PREDICT_LABELS,
    optionCount: QUEUE_PREDICT_KINDS.length,
    prompt: QUEUE_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a queue action, the question offers it,
 * and it is the next step's action.
 */
export function checkQueueAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isQueueAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isQueueAction(optionId: string): optionId is QueueAction {
  return (QUEUE_ACTIONS as readonly string[]).includes(optionId);
}
