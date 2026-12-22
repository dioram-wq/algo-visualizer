/**
 * Multiple-choice check for the weighted grid Dijkstra step a player is
 * about to take. The correct option is the next step's action. The search
 * records an insertion of the start, a settlement of the closest frontier
 * cell, a relaxation that gives a neighbor a strictly cheaper distance, the
 * goal when that cell is settled, and no path when the frontier empties. A
 * wall, a cell off the grid, a settled cell, and a neighbor whose path is
 * not cheaper are skipped without a step, so they are not options. The
 * opening insertion is only the first recorded step. Later relaxations are
 * open neighbors. The last step of the trace has no question.
 */

import type { GridDijkstraAction, GridDijkstraStep } from "./algorithms/grid-dijkstra.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  type PredictQuestion,
  type PredictRandom,
} from "./predict.ts";

export const GRID_DIJKSTRA_PREDICT_PROMPT =
  "Will the next step settle a cell, relax a neighbor, reach the goal, or finish with no path?";

/** Actions a later step can take. The opening insertion is step 0; later relaxations are neighbors. */
export const GRID_DIJKSTRA_PREDICT_KINDS = [
  "settle",
  "relax",
  "found",
  "no-path",
] as const satisfies readonly GridDijkstraAction[];

export const GRID_DIJKSTRA_PREDICT_LABELS: Record<GridDijkstraAction, string> = {
  insert: "Insert the start at distance 0",
  settle: "Settle the closest cell",
  relax: "Relax a neighbor with a strictly cheaper path",
  found: "Reach the goal",
  "no-path": "Finish: there is no path",
};

const GRID_DIJKSTRA_ACTIONS: readonly GridDijkstraAction[] = [
  "insert",
  "settle",
  "relax",
  "found",
  "no-path",
];

/**
 * Question about the weighted grid Dijkstra step after `index`.
 * Returns null when that step does not exist.
 */
export function buildGridDijkstraQuestion(
  steps: readonly GridDijkstraStep[],
  index: number,
  random?: PredictRandom,
): PredictQuestion | null {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.action,
    kinds: GRID_DIJKSTRA_PREDICT_KINDS,
    labels: GRID_DIJKSTRA_PREDICT_LABELS,
    optionCount: GRID_DIJKSTRA_PREDICT_KINDS.length,
    prompt: GRID_DIJKSTRA_PREDICT_PROMPT,
    random,
  });
}

/**
 * True when `optionId` is a weighted grid Dijkstra action, the question
 * offers it, and it is the next step's action.
 */
export function checkGridDijkstraAnswer(question: PredictQuestion, optionId: string): boolean {
  if (!isGridDijkstraAction(optionId)) return false;
  return checkPredictAnswer(question, optionId);
}

function isGridDijkstraAction(optionId: string): optionId is GridDijkstraAction {
  return (GRID_DIJKSTRA_ACTIONS as readonly string[]).includes(optionId);
}
