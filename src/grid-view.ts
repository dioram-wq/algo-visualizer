import { GRID_ASTAR_CODE, gridAstarSteps } from "./algorithms/grid-astar.ts";
import { GRID_BFS_CODE, gridBfsSteps, type GridPoint } from "./algorithms/grid-bfs.ts";
import { GRID_DFS_CODE, gridDfsSteps } from "./algorithms/grid-dfs.ts";
import { GRID_DIJKSTRA_CODE, gridDijkstraSteps } from "./algorithms/grid-dijkstra.ts";
import { createCodePanel, type CodeListing } from "./code-panel.ts";
import { buildGridAstarQuestion, checkGridAstarAnswer } from "./grid-astar-predict.ts";
import { buildGridBfsQuestion, checkGridBfsAnswer } from "./grid-bfs-predict.ts";
import { buildGridDfsQuestion, checkGridDfsAnswer } from "./grid-dfs-predict.ts";
import { buildGridDijkstraQuestion, checkGridDijkstraAnswer } from "./grid-dijkstra-predict.ts";
import {
  gridAstarFrame,
  gridAstarResultLabel,
  gridBoardLabel,
  gridCellLabel,
  gridDfsFrame,
  gridDijkstraFrame,
  gridDijkstraResultLabel,
  gridFrame,
  gridLegend,
  gridResultLabel,
  GRID_CELL_GAP,
  GRID_CELL_SIZE,
  type GridCellView,
  type GridFrame,
  type GridSearchKind,
} from "./grid-layout.ts";
import { parseGrid } from "./parse-grid.ts";
import { DEFAULT_WEIGHTED_GRID, parseWeightedGrid } from "./parse-weighted-grid.ts";
import { createPlayback } from "./playback.ts";
import { createPredictRandom, type PredictQuestion, type PredictRandom } from "./predict.ts";
import {
  emptyPredictAttempts,
  formatPredictScore,
  recordPredictAttempt,
  type PredictAttempt,
} from "./predict-score.ts";

export const DEFAULT_GRID = ["S.#.", "..#.", "...G"].join("\n");

const PLAYBACK_SPEEDS = [
  { value: 0.5, label: "0.5×" },
  { value: 1, label: "1×" },
  { value: 2, label: "2×" },
  { value: 4, label: "4×" },
] as const;

const BFS_INTRO =
  'Breadth-first search leaves the start and spreads one cell at a time, looking up, then right, then down, then left. A wall cannot be entered. The queue is the frontier, and a cell is visited when it leaves the queue. Reaching the goal colors a shortest path. Draw each row on its own line: "." is open, "#" is a wall, "S" is the start, and "G" is the goal. Use "@" when the start and the goal are the same cell.';

const DFS_INTRO =
  'Depth-first search leaves the start and follows one branch as far as it can, looking up, then right, then down, then left. A wall cannot be entered. The stack is the frontier, and a cell is visited when it is popped. Popping a cell that is not a child of the cell just visited is a backtrack. Reaching the goal colors the path the search followed, which can be longer than a shortest path. Draw each row on its own line: "." is open, "#" is a wall, "S" is the start, and "G" is the goal. Use "@" when the start and the goal are the same cell.';

const DIJKSTRA_INTRO =
  'Dijkstra leaves the start at distance 0 and settles the closest cell in the frontier, looking up, then right, then down, then left. Stepping onto a cell costs that cell\'s weight. A wall cannot be entered. Each open cell shows its weight, and a reached cell also shows its best distance. Reaching the goal colors a lowest-cost path, which can use more hops than breadth-first search when those hops avoid a heavy cell. Draw each row on its own line. A positive integer is an open cell of that weight, "." is an open cell of weight 1, "#" is a wall, "S" is the start, and "G" is the goal. Write "S:4" or "G:4" to set that cell\'s weight, and "@" when the start and the goal are the same cell.';

const ASTAR_INTRO =
  'A* leaves the start at g 0 and settles the frontier cell with the lowest f, looking up, then right, then down, then left. h is the Manhattan distance from the cell to the goal, and f is g + h. Stepping onto a cell costs that cell\'s weight. A wall cannot be entered. Each open cell shows its weight, and a reached cell also shows its g, h, and f. Reaching the goal colors a lowest-cost path, which can use more hops than breadth-first search when those hops avoid a heavy cell. Draw each row on its own line. A positive integer is an open cell of that weight, "." is an open cell of weight 1, "#" is a wall, "S" is the start, and "G" is the goal. Write "S:4" or "G:4" to set that cell\'s weight, and "@" when the start and the goal are the same cell.';

interface GridCaptionStep {
  readonly message: string;
  readonly action: string;
  readonly path: readonly GridPoint[];
  /** Present on a search that has a code listing. */
  readonly line?: number;
}

interface GridPredict<Step extends GridCaptionStep> {
  build(steps: readonly Step[], index: number, random?: PredictRandom): PredictQuestion | null;
  check(question: PredictQuestion, optionId: string): boolean;
}

interface PredictRound {
  readonly question: PredictQuestion;
  readonly verdict: { readonly chosenId: string; readonly correct: boolean } | null;
}

interface GridPlayer<Step extends GridCaptionStep> {
  readonly kind: GridSearchKind;
  readonly title: string;
  readonly intro: string;
  readonly preset: string;
  readonly run: (text: string) => Step[];
  readonly frame: (step: Step) => GridFrame;
  readonly caption: (step: Step) => string;
  /** Pseudocode for this search, or null when the generator does not record a line yet. */
  readonly code: CodeListing | null;
  /**
   * Predict-next-step check, or null when this search does not ask yet.
   * Breadth-first search, depth-first search, Dijkstra, and A* ask.
   */
  readonly predict: GridPredict<Step> | null;
}

/** Mount the grid breadth-first search player. The returned function stops its timer and key handling. */
export function mountGridBfs(stage: HTMLElement): () => void {
  return mountGridPlayer(stage, {
    kind: "bfs",
    title: "Grid breadth-first search",
    intro: BFS_INTRO,
    preset: DEFAULT_GRID,
    run: (text) => {
      const parsed = parseGrid(text);
      return gridBfsSteps(parsed.grid, parsed.start, parsed.goal);
    },
    frame: gridFrame,
    caption: (step) => gridResultLabel(step, "bfs"),
    code: GRID_BFS_CODE,
    predict: {
      build: buildGridBfsQuestion,
      check: checkGridBfsAnswer,
    },
  });
}

/** Mount the grid depth-first search player. The returned function stops its timer and key handling. */
export function mountGridDfs(stage: HTMLElement): () => void {
  return mountGridPlayer(stage, {
    kind: "dfs",
    title: "Grid depth-first search",
    intro: DFS_INTRO,
    preset: DEFAULT_GRID,
    run: (text) => {
      const parsed = parseGrid(text);
      return gridDfsSteps(parsed.grid, parsed.start, parsed.goal);
    },
    frame: gridDfsFrame,
    caption: (step) => gridResultLabel(step, "dfs"),
    code: GRID_DFS_CODE,
    predict: {
      build: buildGridDfsQuestion,
      check: checkGridDfsAnswer,
    },
  });
}

/** Mount the weighted grid Dijkstra player. The returned function stops its timer and key handling. */
export function mountGridDijkstra(stage: HTMLElement): () => void {
  return mountGridPlayer(stage, {
    kind: "dijkstra",
    title: "Weighted grid Dijkstra",
    intro: DIJKSTRA_INTRO,
    preset: DEFAULT_WEIGHTED_GRID,
    run: (text) => {
      const parsed = parseWeightedGrid(text);
      return gridDijkstraSteps(parsed.grid, parsed.start, parsed.goal, parsed.weights);
    },
    frame: gridDijkstraFrame,
    caption: gridDijkstraResultLabel,
    code: GRID_DIJKSTRA_CODE,
    predict: {
      build: buildGridDijkstraQuestion,
      check: checkGridDijkstraAnswer,
    },
  });
}

/** Mount the weighted grid A* player. The returned function stops its timer and key handling. */
export function mountGridAstar(stage: HTMLElement): () => void {
  return mountGridPlayer(stage, {
    kind: "astar",
    title: "Weighted grid A*",
    intro: ASTAR_INTRO,
    preset: DEFAULT_WEIGHTED_GRID,
    run: (text) => {
      const parsed = parseWeightedGrid(text);
      return gridAstarSteps(parsed.grid, parsed.start, parsed.goal, parsed.weights);
    },
    frame: gridAstarFrame,
    caption: gridAstarResultLabel,
    code: GRID_ASTAR_CODE,
    predict: {
      build: buildGridAstarQuestion,
      check: checkGridAstarAnswer,
    },
  });
}

function mountGridPlayer<Step extends GridCaptionStep>(stage: HTMLElement, player: GridPlayer<Step>): () => void {
  stage.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = player.title;
  const intro = document.createElement("p");
  intro.className = "intro";
  intro.textContent = player.intro;

  const form = document.createElement("form");
  form.className = "controls";
  const gridLabel = area("Grid", "grid", player.preset);
  const gridInput = gridLabel.querySelector("textarea");
  if (!gridInput) throw new Error("Missing grid input");
  const runButton = document.createElement("button");
  runButton.type = "submit";
  runButton.textContent = "Run";
  form.append(gridLabel, runButton);

  const error = document.createElement("p");
  error.className = "error";
  error.setAttribute("role", "alert");
  error.hidden = true;

  const toolbar = document.createElement("div");
  toolbar.className = "toolbar";
  const previous = document.createElement("button");
  previous.type = "button";
  previous.textContent = "Previous";
  const play = document.createElement("button");
  play.type = "button";
  play.textContent = "Play";
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = "Next";
  const speedLabel = document.createElement("label");
  speedLabel.className = "speed";
  speedLabel.textContent = "Speed";
  const speedSelect = document.createElement("select");
  speedSelect.name = "speed";
  for (const option of PLAYBACK_SPEEDS) {
    const item = document.createElement("option");
    item.value = String(option.value);
    item.textContent = option.label;
    item.selected = option.value === 1;
    speedSelect.append(item);
  }
  speedLabel.append(speedSelect);
  const stepLabel = document.createElement("label");
  stepLabel.className = "step-scrubber";
  stepLabel.textContent = "Step";
  const stepScrubber = document.createElement("input");
  stepScrubber.type = "range";
  stepScrubber.name = "step";
  stepScrubber.min = "0";
  stepScrubber.max = "0";
  stepScrubber.step = "1";
  stepScrubber.value = "0";
  stepScrubber.disabled = true;
  stepLabel.append(stepScrubber);
  const predict = player.predict;
  const predictInput = predict === null ? null : document.createElement("input");
  const progress = document.createElement("p");
  progress.className = "progress";
  if (predictInput) {
    const predictLabel = document.createElement("label");
    predictLabel.className = "predict-toggle";
    predictInput.type = "checkbox";
    predictInput.name = "predict";
    predictLabel.append(predictInput, document.createTextNode("Predict next step"));
    toolbar.append(previous, play, next, stepLabel, speedLabel, predictLabel, progress);
  } else {
    toolbar.append(previous, play, next, stepLabel, speedLabel, progress);
  }

  const scene = document.createElement("div");
  scene.className = "grid-scene";
  const board = document.createElement("div");
  board.className = "grid-board";
  board.setAttribute("role", "grid");
  const result = document.createElement("p");
  result.className = "grid-result";
  scene.append(board, result);

  const legend = document.createElement("ul");
  legend.className = "legend";
  for (const item of gridLegend(player.kind)) {
    legend.append(legendItem(`is-${item.shade}`, item.text));
  }

  const code = player.code === null ? null : createCodePanel(player.code);

  const message = document.createElement("p");
  message.className = "message";
  message.setAttribute("aria-live", "polite");

  const predictPanel = predict === null ? null : document.createElement("section");
  const predictPrompt = predictPanel === null ? null : document.createElement("p");
  const predictOptions = predictPanel === null ? null : document.createElement("div");
  const predictFeedback = predictPanel === null ? null : document.createElement("p");
  const predictScore = predictPanel === null ? null : document.createElement("p");
  if (predictPanel && predictPrompt && predictOptions && predictFeedback && predictScore) {
    predictPanel.className = "predict";
    predictPanel.hidden = true;
    predictPrompt.className = "predict-prompt";
    predictOptions.className = "predict-options";
    predictOptions.setAttribute("role", "group");
    predictOptions.setAttribute("aria-label", "What happens next?");
    predictFeedback.className = "predict-feedback";
    predictFeedback.setAttribute("role", "status");
    predictScore.className = "predict-score";
    predictScore.setAttribute("aria-live", "polite");
    predictPanel.append(predictPrompt, predictOptions, predictFeedback, predictScore);
  }

  const pieces: Node[] = [heading, intro, form, error, toolbar, scene, legend];
  if (predictPanel) pieces.push(predictPanel);
  if (code) pieces.push(code.element);
  pieces.push(message);
  stage.append(...pieces);

  let steps: Step[] = [];
  let predictOn = false;
  let round: PredictRound | null = null;
  let revealed: PredictRound | null = null;
  let attempts: readonly PredictAttempt[] = emptyPredictAttempts();
  const playback = createPlayback();

  const showError = (text: string): void => {
    steps = [];
    round = null;
    attempts = emptyPredictAttempts();
    playback.pause();
    playback.setLength(0);
    error.hidden = false;
    error.textContent = text;
    render();
  };

  const render = (): void => {
    const atEnd = playback.length === 0 || playback.index >= playback.length - 1;
    const asking = predictOn && round !== null && round.verdict === null;
    previous.disabled = !playback.canStepBack;
    next.disabled = atEnd || asking;
    play.disabled = predictOn || (!playback.playing && atEnd);
    play.title = predictOn ? "Turn off Predict next step to play straight through." : "";
    play.textContent = playback.playing ? "Pause" : "Play";
    play.setAttribute("aria-pressed", playback.playing ? "true" : "false");
    speedSelect.disabled = playback.length === 0;
    const lastStep = Math.max(0, playback.length - 1);
    stepScrubber.min = "0";
    stepScrubber.max = String(lastStep);
    stepScrubber.value = String(Math.min(playback.index, lastStep));
    stepScrubber.disabled = playback.length < 2;

    const current = steps[playback.index];
    if (!current || playback.length === 0) {
      progress.textContent = "No steps";
      board.classList.remove("is-blocked");
      board.setAttribute("aria-label", gridBoardLabel({ blocked: false, reached: false }, player.kind));
      board.style.width = "";
      board.replaceChildren();
      result.textContent = "";
      result.classList.remove("is-blocked");
      code?.setLine(null);
      message.textContent = "";
      renderPredict();
      return;
    }

    error.hidden = true;
    error.textContent = "";
    progress.textContent = `Step ${playback.index + 1} of ${playback.length}`;
    message.textContent = current.message;
    code?.setLine(current.line ?? null);
    const frame = player.frame(current);
    board.classList.toggle("is-blocked", frame.blocked);
    board.setAttribute("aria-label", gridBoardLabel(frame, player.kind));
    board.style.gap = `${GRID_CELL_GAP}px`;
    board.style.width = `${frame.width}px`;
    board.replaceChildren(...renderRows(frame, player.kind));
    result.classList.toggle("is-blocked", frame.blocked);
    result.textContent = player.caption(current);
    renderPredict();
  };

  const renderPredict = (): void => {
    if (!predictPanel || !predictPrompt || !predictOptions || !predictFeedback || !predictScore) return;
    const hasSteps = playback.length > 0 && steps.length > 0;
    predictPanel.hidden = !predictOn || !hasSteps;
    predictOptions.replaceChildren();
    predictOptions.setAttribute("aria-label", round?.question.prompt ?? "What happens next?");
    predictFeedback.textContent = "";
    predictFeedback.classList.remove("is-correct", "is-wrong");
    predictPrompt.classList.toggle("is-asking", round !== null);

    if (!predictOn || !hasSteps) {
      predictPrompt.textContent = "";
      predictScore.textContent = "";
      revealed = null;
      return;
    }

    predictScore.textContent = formatPredictScore(attempts);

    if (!round) {
      const atEnd = playback.index >= playback.length - 1;
      predictPrompt.textContent = atEnd
        ? "This is the last step."
        : "Press Next to predict the following step.";
      revealed = null;
      return;
    }

    predictPrompt.textContent = round.question.prompt;
    for (const option of round.question.options) {
      const button = document.createElement("button");
      button.type = "button";
      const chosen = round.verdict?.chosenId === option.id;
      const isCorrectOption = option.id === round.question.correctId;
      let text = option.label;
      if (round.verdict && isCorrectOption) {
        button.classList.add("is-correct");
        text = `${option.label} (correct)`;
      } else if (round.verdict && chosen) {
        button.classList.add("is-wrong");
        text = `${option.label} (your guess)`;
      }
      button.textContent = text;
      button.disabled = round.verdict !== null;
      button.addEventListener("click", () => {
        answer(option.id);
      });
      predictOptions.append(button);
    }

    if (round.verdict?.correct) {
      predictFeedback.textContent = "Correct.";
      predictFeedback.classList.add("is-correct");
    } else if (round.verdict) {
      const correctOption = round.question.options.find(
        (option) => option.id === round?.question.correctId,
      );
      predictFeedback.textContent = correctOption
        ? `Not quite. ${correctOption.label}.`
        : "Not quite.";
      predictFeedback.classList.add("is-wrong");
    }

    if (round !== revealed) {
      revealed = round;
      revealPredict();
    }
  };

  /** Keep the grid and the question on screen together. */
  const revealPredict = (): void => {
    if (!predictPanel) return;
    const margin = 16;
    const sceneRect = scene.getBoundingClientRect();
    const panelRect = predictPanel.getBoundingClientRect();
    const top = Math.min(sceneRect.top, panelRect.top);
    const bottom = Math.max(sceneRect.bottom, panelRect.bottom);
    const height = bottom - top;
    const viewHeight = window.innerHeight;
    const idealTop = height + margin * 2 <= viewHeight ? (viewHeight - height) / 2 : margin;
    const delta = top - idealTop;
    if (Math.abs(delta) < 1) return;
    window.scrollBy({ top: delta, left: 0 });
  };

  const answer = (optionId: string): void => {
    if (!predict || !round || round.verdict) return;
    const correct = predict.check(round.question, optionId);
    attempts = recordPredictAttempt(attempts, playback.index, correct);
    round = {
      question: round.question,
      verdict: { chosenId: optionId, correct },
    };
    playback.next();
    render();
  };

  const requestAdvance = (): void => {
    if (!predictOn || !predict) {
      playback.next();
      return;
    }
    if (round && round.verdict === null) return;
    if (playback.length === 0 || playback.index >= playback.length - 1) return;
    const question = predict.build(steps, playback.index, createPredictRandom(playback.index + 1));
    if (!question) return;
    round = { question, verdict: null };
    render();
  };

  const retreat = (): void => {
    round = null;
    playback.previous();
    render();
  };

  const jumpToStep = (): void => {
    round = null;
    playback.goTo(Number(stepScrubber.value));
    render();
  };

  const run = (): void => {
    let nextSteps: Step[];
    try {
      nextSteps = player.run(gridInput.value);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "The grid search failed.");
      return;
    }
    round = null;
    attempts = emptyPredictAttempts();
    playback.pause();
    steps = nextSteps;
    playback.setLength(nextSteps.length);
    playback.reset();
    // Length and index can both be unchanged, so render even when playback stays quiet.
    render();
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run();
  });
  previous.addEventListener("click", () => {
    if (predict) retreat();
    else playback.previous();
  });
  play.addEventListener("click", () => {
    if (predictOn) return;
    if (playback.playing) playback.pause();
    else playback.play();
  });
  next.addEventListener("click", () => {
    if (predict) requestAdvance();
    else playback.next();
  });
  predictInput?.addEventListener("change", () => {
    predictOn = predictInput.checked;
    round = null;
    attempts = emptyPredictAttempts();
    if (predictOn) playback.pause();
    render();
  });
  stepScrubber.addEventListener("input", () => {
    jumpToStep();
  });
  speedSelect.addEventListener("change", () => {
    playback.setSpeed(Number(speedSelect.value));
  });
  const unsubscribe = playback.subscribe(render);
  const onKeyDown = (event: KeyboardEvent): void => {
    if (isTypingTarget(event.target)) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (predict) retreat();
      else playback.previous();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (predict) requestAdvance();
      else playback.next();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  run();

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    unsubscribe();
    playback.dispose();
  };
}

function area(labelText: string, name: string, value: string): HTMLLabelElement {
  const label = document.createElement("label");
  label.textContent = labelText;
  const input = document.createElement("textarea");
  input.name = name;
  input.value = value;
  input.rows = 4;
  input.wrap = "off";
  input.spellcheck = false;
  input.autocomplete = "off";
  label.append(input);
  return label;
}

function legendItem(kind: string, text: string): HTMLLIElement {
  const item = document.createElement("li");
  const swatch = document.createElement("span");
  swatch.className = `swatch ${kind}`;
  swatch.setAttribute("aria-hidden", "true");
  item.append(swatch, document.createTextNode(text));
  return item;
}

function renderRows(frame: GridFrame, kind: GridSearchKind): HTMLElement[] {
  const size = frame.cellSize ?? GRID_CELL_SIZE;
  return frame.cells.map((line) => {
    const row = document.createElement("div");
    row.className = "grid-row";
    row.setAttribute("role", "row");
    row.style.gap = `${GRID_CELL_GAP}px`;
    row.replaceChildren(...line.map((cell) => renderCell(cell, kind, size)));
    return row;
  });
}

function renderCell(cell: GridCellView, kind: GridSearchKind, size: number): HTMLElement {
  const element = document.createElement("div");
  element.className = `grid-cell is-${cell.shade}`;
  element.setAttribute("role", "gridcell");
  element.setAttribute("aria-label", gridCellLabel(cell, kind));
  element.style.width = `${size}px`;
  element.style.height = `${size}px`;
  if (cell.weight !== undefined && cell.shade !== "wall") {
    element.classList.add("is-weighted");
    const weight = document.createElement("span");
    weight.className = "cell-weight";
    weight.textContent = weightedMark(cell);
    if (cell.g !== undefined || cell.h !== undefined || cell.f !== undefined) {
      const scores = document.createElement("span");
      scores.className = "cell-scores";
      scores.title = "g/h/f";
      if (cell.g !== undefined && cell.g !== null && cell.h !== undefined && cell.h !== null && cell.f !== undefined && cell.f !== null) {
        scores.textContent = `${formatCellNumber(cell.g)}/${formatCellNumber(cell.h)}/${formatCellNumber(cell.f)}`;
      }
      element.append(weight, scores);
      return element;
    }
    const distance = document.createElement("span");
    distance.className = "cell-distance";
    if (cell.distance !== undefined && cell.distance !== null) {
      distance.textContent = formatCellNumber(cell.distance);
    }
    element.append(weight, distance);
    return element;
  }
  const mark = marker(cell);
  if (mark !== "") element.textContent = mark;
  return element;
}

function weightedMark(cell: GridCellView): string {
  const weight = formatCellNumber(cell.weight ?? 0);
  if (cell.start && cell.goal) return `@ ${weight}`;
  if (cell.start) return `S ${weight}`;
  if (cell.goal) return `G ${weight}`;
  return weight;
}

function formatCellNumber(value: number): string {
  return Object.is(value, -0) ? "0" : String(value);
}

function marker(cell: GridCellView): string {
  if (cell.start && cell.goal) return "@";
  if (cell.start) return "S";
  if (cell.goal) return "G";
  return "";
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && target.type !== "checkbox";
}
