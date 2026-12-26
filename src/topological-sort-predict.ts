/**
 * Multiple-choice check for the topological sort step a player is about to
 * take. The correct option is the next step's action. Kahn's algorithm
 * records the in-degree of every node, the opening ready queue of nodes
 * with in-degree 0, each dequeue that appends a node to the order, each
 * decrement of an outgoing neighbor, each enqueue of a neighbor whose
 * in-degree reaches 0, a finished order, and a cycle when leftover nodes
 * remain. Counting in-degrees is only the first recorded step. The last
 * step of the trace has no question.
 */

import type { TopologicalSortAction, TopologicalSortStep } from "./algorithms/topological-sort.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const TOPOLOGICAL_SORT_PREDICT_PROMPT =
  "Will the next step enqueue every node with in-degree 0, dequeue a node, decrement a neighbor's in-degree, enqueue a neighbor whose in-degree reaches 0, finish with a valid order, or report a cycle?";

/** Actions a later step can take. Counting in-degrees is step 0, so it is not offered. */
export const TOPOLOGICAL_SORT_PREDICT_KINDS = [
  "ready",
  "dequeue",
  "decrement",
  "enqueue",
  "done",
  "cycle",
] as const satisfies readonly TopologicalSortAction[];

export const TOPOLOGICAL_SORT_PREDICT_LABELS: Record<TopologicalSortAction, string> = {
  degrees: "Count the in-degree of each node",
  ready: "Enqueue every node with in-degree 0",
  dequeue: "Dequeue a node and append it to the order",
  decrement: "Decrement a neighbor's in-degree",
  enqueue: "Enqueue a neighbor whose in-degree reaches 0",
  done: "Finish with a valid topological order",
  cycle: "Report a cycle",
};

const TOPOLOGICAL_SORT_ACTIONS: readonly TopologicalSortAction[] = [
  "degrees",
  "ready",
  "dequeue",
  "decrement",
  "enqueue",
  "done",
  "cycle",
];

/**
 * Question about the topological sort step after `index`.
 * Returns null when that step does not exist.
 */
export function buildTopologicalSortQuestion(
  steps: readonly TopologicalSortStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: TOPOLOGICAL_SORT_PREDICT_KINDS,
    labels: TOPOLOGICAL_SORT_PREDICT_LABELS,
    optionCount: TOPOLOGICAL_SORT_PREDICT_KINDS.length,
    prompt: TOPOLOGICAL_SORT_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a topological sort action, the question offers it,
 * and it is the next step's action.
 */
export function checkTopologicalSortAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isTopologicalSortAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isTopologicalSortAction(optionId: string): optionId is TopologicalSortAction {
  return (TOPOLOGICAL_SORT_ACTIONS as readonly string[]).includes(optionId);
}
