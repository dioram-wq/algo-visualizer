import {
  GRID_BFS_CODE,
  gridBfsSteps,
  type GridBfsStep,
  type GridCell,
  type GridPoint,
} from "./algorithms/grid-bfs.ts";
import { GRID_DFS_CODE, gridDfsSteps, type GridDfsStep } from "./algorithms/grid-dfs.ts";
import { createCodePanel, type CodeListing } from "./code-panel.ts";
import {
  gridBoardLabel,
  gridCellLabel,
  gridDfsFrame,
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
import { createPlayback } from "./playback.ts";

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

interface GridCaptionStep {
  readonly message: string;
  readonly action: GridBfsStep["action"] | GridDfsStep["action"];
  readonly path: readonly GridPoint[];
  /** Present on a search that has a code listing. */
  readonly line?: number;
}

interface GridPlayer<Step extends GridCaptionStep> {
  readonly kind: GridSearchKind;
  readonly title: string;
  readonly intro: string;
  readonly run: (
    grid: readonly (readonly GridCell[])[],
    start: GridPoint,
    goal: GridPoint,
  ) => Step[];
  readonly frame: (step: Step) => GridFrame;
  /** Pseudocode for this search, or null when the generator does not record a line yet. */
  readonly code: CodeListing | null;
}

/** Mount the grid breadth-first search player. The returned function stops its timer and key handling. */
export function mountGridBfs(stage: HTMLElement): () => void {
  return mountGridPlayer(stage, {
    kind: "bfs",
    title: "Grid breadth-first search",
    intro: BFS_INTRO,
    run: gridBfsSteps,
    frame: gridFrame,
    code: GRID_BFS_CODE,
  });
}

/** Mount the grid depth-first search player. The returned function stops its timer and key handling. */
export function mountGridDfs(stage: HTMLElement): () => void {
  return mountGridPlayer(stage, {
    kind: "dfs",
    title: "Grid depth-first search",
    intro: DFS_INTRO,
    run: gridDfsSteps,
    frame: gridDfsFrame,
    code: GRID_DFS_CODE,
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
  const gridLabel = area("Grid", "grid", DEFAULT_GRID);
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
  const progress = document.createElement("p");
  progress.className = "progress";
  toolbar.append(previous, play, next, speedLabel, progress);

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

  if (code === null) stage.append(heading, intro, form, error, toolbar, scene, legend, message);
  else stage.append(heading, intro, form, error, toolbar, scene, legend, code.element, message);

  let steps: Step[] = [];
  const playback = createPlayback();

  const showError = (text: string): void => {
    steps = [];
    playback.pause();
    playback.setLength(0);
    error.hidden = false;
    error.textContent = text;
    render();
  };

  const render = (): void => {
    const atEnd = playback.length === 0 || playback.index >= playback.length - 1;
    previous.disabled = playback.length === 0 || playback.index === 0;
    next.disabled = atEnd;
    play.disabled = !playback.playing && atEnd;
    play.textContent = playback.playing ? "Pause" : "Play";
    play.setAttribute("aria-pressed", playback.playing ? "true" : "false");
    speedSelect.disabled = playback.length === 0;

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
    result.textContent = gridResultLabel(current, player.kind);
  };

  const run = (): void => {
    let nextSteps: Step[];
    try {
      const parsed = parseGrid(gridInput.value);
      nextSteps = player.run(parsed.grid, parsed.start, parsed.goal);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "The grid search failed.");
      return;
    }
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
    playback.previous();
  });
  play.addEventListener("click", () => {
    if (playback.playing) playback.pause();
    else playback.play();
  });
  next.addEventListener("click", () => {
    playback.next();
  });
  speedSelect.addEventListener("change", () => {
    playback.setSpeed(Number(speedSelect.value));
  });
  const unsubscribe = playback.subscribe(render);
  const onKeyDown = (event: KeyboardEvent): void => {
    if (isTypingTarget(event.target)) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      playback.previous();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      playback.next();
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
  return frame.cells.map((line) => {
    const row = document.createElement("div");
    row.className = "grid-row";
    row.setAttribute("role", "row");
    row.style.gap = `${GRID_CELL_GAP}px`;
    row.replaceChildren(...line.map((cell) => renderCell(cell, kind)));
    return row;
  });
}

function renderCell(cell: GridCellView, kind: GridSearchKind): HTMLElement {
  const element = document.createElement("div");
  element.className = `grid-cell is-${cell.shade}`;
  element.setAttribute("role", "gridcell");
  element.setAttribute("aria-label", gridCellLabel(cell, kind));
  element.style.width = `${GRID_CELL_SIZE}px`;
  element.style.height = `${GRID_CELL_SIZE}px`;
  const mark = marker(cell);
  if (mark !== "") element.textContent = mark;
  return element;
}

function marker(cell: GridCellView): string {
  if (cell.start && cell.goal) return "@";
  if (cell.start) return "S";
  if (cell.goal) return "G";
  return "";
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}
