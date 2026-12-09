/**
 * Multiple-choice check for the grid breadth-first search step a player is
 * about to take. The correct option is the next step's action. The search
 * records an enqueue, a visit when a cell is dequeued, the goal when that
 * cell is dequeued, and no path when the frontier empties. A wall, a cell
 * off the grid, and a cell already seen are skipped without a step, so they
 * are not options. The opening enqueue is only the first recorded step.
 * Later enqueues are open neighbors. The last step of the trace has no
 * question.
 */

import type { GridBfsAction, GridBfsStep } from "./algorithms/grid-bfs.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const GRID_BFS_PREDICT_PROMPT =
  "Will the next step dequeue a cell, enqueue a neighbor, reach the goal, or finish with no path?";

/** Actions a later step can take. The opening enqueue is step 0; later enqueues are neighbors. */
export const GRID_BFS_PREDICT_KINDS = [
  "visit",
  "enqueue",
  "found",
  "no-path",
] as const satisfies readonly GridBfsAction[];

export const GRID_BFS_PREDICT_LABELS: Record<GridBfsAction, string> = {
  enqueue: "Enqueue an open neighbor that has not been seen",
  visit: "Dequeue a cell and visit it",
  found: "Reach the goal",
  "no-path": "Finish: there is no path",
};

const GRID_BFS_ACTIONS: readonly GridBfsAction[] = ["enqueue", "visit", "found", "no-path"];

/**
 * Question about the grid breadth-first search step after `index`.
 * Returns null when that step does not exist.
 */
export function buildGridBfsQuestion(
  steps: readonly GridBfsStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: GRID_BFS_PREDICT_KINDS,
    labels: GRID_BFS_PREDICT_LABELS,
    optionCount: GRID_BFS_PREDICT_KINDS.length,
    prompt: GRID_BFS_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a grid breadth-first search action, the question
 * offers it, and it is the next step's action.
 */
export function checkGridBfsAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isGridBfsAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isGridBfsAction(optionId: string): optionId is GridBfsAction {
  return (GRID_BFS_ACTIONS as readonly string[]).includes(optionId);
}
