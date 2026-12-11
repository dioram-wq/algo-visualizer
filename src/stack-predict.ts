/**
 * Multiple-choice check for the stack step a player is about to take.
 * The correct option is the next step's action. Start is only the first
 * recorded step, so the question asks about the actions that can follow:
 * push, pop, peek, or underflow. An empty pop and an empty peek are the
 * same underflow action. The generator has no separate finish action: the
 * last step of the trace has no question.
 */

import type { StackAction, StackStep } from "./algorithms/stack.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const STACK_PREDICT_PROMPT = "Will the next step push, pop, peek, or underflow?";

/** Actions a later step can take. Start is step 0, so it is not offered. */
export const STACK_PREDICT_KINDS = [
  "push",
  "pop",
  "peek",
  "underflow",
] as const satisfies readonly StackAction[];

export const STACK_PREDICT_LABELS: Record<StackAction, string> = {
  start: "Start with the stack",
  push: "Push a value onto the top",
  pop: "Pop the top value",
  peek: "Peek at the top value",
  underflow: "Underflow: the stack is empty",
};

const STACK_ACTIONS: readonly StackAction[] = ["start", "push", "pop", "peek", "underflow"];

/**
 * Question about the stack step after `index`.
 * Returns null when that step does not exist.
 */
export function buildStackQuestion(
  steps: readonly StackStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: STACK_PREDICT_KINDS,
    labels: STACK_PREDICT_LABELS,
    optionCount: STACK_PREDICT_KINDS.length,
    prompt: STACK_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a stack action, the question offers it,
 * and it is the next step's action.
 */
export function checkStackAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isStackAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isStackAction(optionId: string): optionId is StackAction {
  return (STACK_ACTIONS as readonly string[]).includes(optionId);
}
