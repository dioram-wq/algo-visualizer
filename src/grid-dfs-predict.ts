/**
 * Multiple-choice check for the grid depth-first search step a player is
 * about to take. The correct option is the next step's action. The search
 * records a push, a visit when a cell is popped, a backtrack when that cell
 * is not a child of the cell just visited, the goal when the goal is popped,
 * and no path when the stack empties. A wall, a cell off the grid, and a
 * cell already seen are skipped without a step, so they are not options.
 * The opening push is only the first recorded step. Later pushes are open
 * neighbors. The last step of the trace has no question.
 */

import type { GridDfsAction, GridDfsStep } from "./algorithms/grid-dfs.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const GRID_DFS_PREDICT_PROMPT =
  "Will the next step pop a cell and visit it, backtrack to a cell, push a neighbor, reach the goal, or finish with no path?";

/** Actions a later step can take. The opening push is step 0; later pushes are neighbors. */
export const GRID_DFS_PREDICT_KINDS = [
  "visit",
  "backtrack",
  "push",
  "found",
  "no-path",
] as const satisfies readonly GridDfsAction[];

export const GRID_DFS_PREDICT_LABELS: Record<GridDfsAction, string> = {
  push: "Push an open neighbor that has not been seen",
  visit: "Pop a cell and visit it",
  backtrack: "Backtrack to a cell and visit it",
  found: "Reach the goal",
  "no-path": "Finish: there is no path",
};

const GRID_DFS_ACTIONS: readonly GridDfsAction[] = ["push", "visit", "backtrack", "found", "no-path"];

/**
 * Question about the grid depth-first search step after `index`.
 * Returns null when that step does not exist.
 */
export function buildGridDfsQuestion(
  steps: readonly GridDfsStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: GRID_DFS_PREDICT_KINDS,
    labels: GRID_DFS_PREDICT_LABELS,
    optionCount: GRID_DFS_PREDICT_KINDS.length,
    prompt: GRID_DFS_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a grid depth-first search action, the question
 * offers it, and it is the next step's action.
 */
export function checkGridDfsAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isGridDfsAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isGridDfsAction(optionId: string): optionId is GridDfsAction {
  return (GRID_DFS_ACTIONS as readonly string[]).includes(optionId);
}
