/**
 * Multiple-choice check for the weighted grid A* step a player is about to
 * take. The correct option is the next step's action. The search records an
 * insertion of the start, a settlement of the frontier cell with the lowest
 * f, a relaxation that gives a neighbor a strictly cheaper g, the goal when
 * that cell is settled, and no path when the frontier empties. A wall, a
 * cell off the grid, a settled cell, and a neighbor whose path is not
 * cheaper are skipped without a step, so they are not options. The opening
 * insertion is only the first recorded step. Later relaxations are open
 * neighbors. The last step of the trace has no question.
 */

import type { GridAstarAction, GridAstarStep } from "./algorithms/grid-astar.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const GRID_ASTAR_PREDICT_PROMPT =
  "Will the next step settle a cell, relax a neighbor, reach the goal, or finish with no path?";

/** Actions a later step can take. The opening insertion is step 0; later relaxations are neighbors. */
export const GRID_ASTAR_PREDICT_KINDS = [
  "settle",
  "relax",
  "found",
  "no-path",
] as const satisfies readonly GridAstarAction[];

export const GRID_ASTAR_PREDICT_LABELS: Record<GridAstarAction, string> = {
  insert: "Insert the start with g 0",
  settle: "Settle the cell with the lowest f",
  relax: "Relax a neighbor with a strictly cheaper g",
  found: "Reach the goal",
  "no-path": "Finish: there is no path",
};

const GRID_ASTAR_ACTIONS: readonly GridAstarAction[] = [
  "insert",
  "settle",
  "relax",
  "found",
  "no-path",
];

/**
 * Question about the weighted grid A* step after `index`.
 * Returns null when that step does not exist.
 */
export function buildGridAstarQuestion(
  steps: readonly GridAstarStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: GRID_ASTAR_PREDICT_KINDS,
    labels: GRID_ASTAR_PREDICT_LABELS,
    optionCount: GRID_ASTAR_PREDICT_KINDS.length,
    prompt: GRID_ASTAR_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a weighted grid A* action, the question offers it,
 * and it is the next step's action.
 */
export function checkGridAstarAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isGridAstarAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isGridAstarAction(optionId: string): optionId is GridAstarAction {
  return (GRID_ASTAR_ACTIONS as readonly string[]).includes(optionId);
}
