import {
  SELECTION_SORT_CODE,
  selectionSortSteps,
  type SelectionSortStep,
} from "./algorithms/selection-sort.ts";
import { createCodePanel } from "./code-panel.ts";
import { parseNumberList } from "./parse-numbers.ts";
import { createPlayback } from "./playback.ts";
import {
  selectionSortBarClasses,
  selectionSortFrame,
  type SelectionSortBar,
} from "./selection-sort-layout.ts";

/** Same sample as insertion sort, so the two passes can be compared. */
export const DEFAULT_SELECTION_SORT_ARRAY = "5, 2, 4, 6, 1, 3";

const PLAYBACK_SPEEDS = [
  { value: 0.5, label: "0.5×" },
  { value: 1, label: "1×" },
  { value: 2, label: "2×" },
  { value: 4, label: "4×" },
] as const;

/** Mount the selection sort player. The returned function stops its timer and key handling. */
export function mountSelectionSort(stage: HTMLElement): () => void {
  stage.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "Selection sort";
  const intro = document.createElement("p");
  intro.className = "intro";
  intro.textContent =
    "A sorted prefix grows from the left. Each pass takes the next open index as the minimum, scans the rest for a smaller value, and swaps that minimum into place.";

  const form = document.createElement("form");
  form.className = "controls";
  const valuesLabel = field("Array", "values", DEFAULT_SELECTION_SORT_ARRAY);
  const valuesInput = valuesLabel.querySelector("input");
  if (!valuesInput) {
    throw new Error("Missing selection sort input");
  }
  valuesInput.spellcheck = false;
  valuesInput.autocomplete = "off";
  const runButton = document.createElement("button");
  runButton.type = "submit";
  runButton.textContent = "Run";
  form.append(valuesLabel, runButton);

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
  const progress = document.createElement("p");
  progress.className = "progress";
  toolbar.append(previous, play, next, stepLabel, speedLabel, progress);

  const bars = document.createElement("div");
  bars.className = "bars";
  bars.setAttribute("role", "list");
  bars.setAttribute("aria-label", "Array bars");

  const legend = document.createElement("ul");
  legend.className = "legend";
  legend.append(
    legendItem("in-prefix", "sorted prefix"),
    legendItem("is-min", "current minimum"),
    legendItem("is-compare", "compared"),
    legendItem("is-swap", "swapped"),
  );

  const code = createCodePanel(SELECTION_SORT_CODE);

  const message = document.createElement("p");
  message.className = "message";
  message.setAttribute("aria-live", "polite");

  stage.append(heading, intro, form, error, toolbar, bars, legend, code.element, message);

  let steps: SelectionSortStep[] = [];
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
    previous.disabled = !playback.canStepBack;
    next.disabled = atEnd;
    play.disabled = !playback.playing && atEnd;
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
      bars.setAttribute("aria-label", "Array bars");
      bars.replaceChildren();
      code.setLine(null);
      message.textContent = "";
      return;
    }

    error.hidden = true;
    error.textContent = "";
    progress.textContent = `Step ${playback.index + 1} of ${playback.length}`;
    message.textContent = current.message;
    code.setLine(current.line);
    const frame = selectionSortFrame(current);
    bars.setAttribute("aria-label", frame.empty ? "Empty array" : "Array bars");
    bars.replaceChildren(...frame.bars.map(renderBar));
  };

  const retreat = (): void => {
    playback.previous();
    render();
  };

  const jumpToStep = (): void => {
    playback.goTo(Number(stepScrubber.value));
    render();
  };

  const run = (): void => {
    let values: number[];
    try {
      values = parseNumberList(valuesInput.value);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "Could not read the input.");
      return;
    }
    let nextSteps: SelectionSortStep[];
    try {
      nextSteps = selectionSortSteps(values);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "Selection sort failed.");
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
    retreat();
  });
  play.addEventListener("click", () => {
    if (playback.playing) playback.pause();
    else playback.play();
  });
  next.addEventListener("click", () => {
    playback.next();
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
      retreat();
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

function field(labelText: string, name: string, value: string): HTMLLabelElement {
  const label = document.createElement("label");
  label.textContent = labelText;
  const input = document.createElement("input");
  input.name = name;
  input.type = "text";
  input.value = value;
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

function renderBar(bar: SelectionSortBar): HTMLDivElement {
  const element = document.createElement("div");
  element.className = ["bar", ...selectionSortBarClasses(bar)].join(" ");
  element.setAttribute("role", "listitem");

  const valueEl = document.createElement("span");
  valueEl.className = "value";
  valueEl.textContent = String(bar.value);
  const column = document.createElement("span");
  column.className = "column";
  column.style.height = `${bar.height}px`;
  column.setAttribute("aria-hidden", "true");
  const indexEl = document.createElement("span");
  indexEl.className = "index";
  indexEl.textContent = String(bar.index);
  element.append(valueEl, column, indexEl);
  return element;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && target.type !== "checkbox";
}
