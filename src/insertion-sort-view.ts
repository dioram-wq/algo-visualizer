import {
  INSERTION_SORT_CODE,
  insertionSortSteps,
  type InsertionSortStep,
} from "./algorithms/insertion-sort.ts";
import { createCodePanel } from "./code-panel.ts";
import {
  buildInsertionSortQuestion,
  checkInsertionSortAnswer,
} from "./insertion-sort-predict.ts";
import { parseNumberList } from "./parse-numbers.ts";
import { createPlayback } from "./playback.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  emptyPredictAttempts,
  formatPredictScore,
  recordPredictAttempt,
  type PredictAttempt,
} from "./predict-score.ts";

const DEFAULT_ARRAY = "5, 2, 4, 6, 1, 3";
const PLAYBACK_SPEEDS = [
  { value: 0.5, label: "0.5×" },
  { value: 1, label: "1×" },
  { value: 2, label: "2×" },
  { value: 4, label: "4×" },
] as const;

interface PredictRound {
  readonly question: PredictQuestion;
  readonly verdict: { readonly chosenId: string; readonly correct: boolean } | null;
}

/** Mount the insertion sort player. The returned function stops its timer and key handling. */
export function mountInsertionSort(stage: HTMLElement): () => void {
  stage.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "Insertion sort";
  const intro = document.createElement("p");
  intro.className = "intro";
  intro.textContent =
    "A sorted prefix grows from the left. Each step compares the next value with the one before it and swaps until that value is in place.";

  const form = document.createElement("form");
  form.className = "controls";
  const valuesLabel = field("Array", "values", DEFAULT_ARRAY);
  const valuesInput = valuesLabel.querySelector("input");
  if (!valuesInput) {
    throw new Error("Missing insertion sort input");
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
  const predictLabel = document.createElement("label");
  predictLabel.className = "predict-toggle";
  const predictInput = document.createElement("input");
  predictInput.type = "checkbox";
  predictInput.name = "predict";
  predictLabel.append(predictInput, document.createTextNode("Predict next step"));
  const progress = document.createElement("p");
  progress.className = "progress";
  toolbar.append(previous, play, next, stepLabel, speedLabel, predictLabel, progress);

  const bars = document.createElement("div");
  bars.className = "bars";
  bars.setAttribute("role", "list");
  bars.setAttribute("aria-label", "Array bars");

  const legend = document.createElement("ul");
  legend.className = "legend";
  legend.append(
    legendItem("in-prefix", "sorted prefix"),
    legendItem("is-compare", "compared"),
    legendItem("is-swap", "swapped"),
  );

  const code = createCodePanel(INSERTION_SORT_CODE);

  const message = document.createElement("p");
  message.className = "message";
  message.setAttribute("aria-live", "polite");

  const predictPanel = document.createElement("section");
  predictPanel.className = "predict";
  predictPanel.hidden = true;
  const predictPrompt = document.createElement("p");
  predictPrompt.className = "predict-prompt";
  const predictOptions = document.createElement("div");
  predictOptions.className = "predict-options";
  predictOptions.setAttribute("role", "group");
  predictOptions.setAttribute("aria-label", "What happens next?");
  const predictFeedback = document.createElement("p");
  predictFeedback.className = "predict-feedback";
  predictFeedback.setAttribute("role", "status");
  const predictScore = document.createElement("p");
  predictScore.className = "predict-score";
  predictScore.setAttribute("aria-live", "polite");
  predictPanel.append(predictPrompt, predictOptions, predictFeedback, predictScore);

  stage.append(
    heading,
    intro,
    form,
    error,
    toolbar,
    bars,
    legend,
    predictPanel,
    code.element,
    message,
  );

  let steps: InsertionSortStep[] = [];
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

  const renderPredict = (): void => {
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

  /** Keep the bars and the question on screen together. */
  const revealPredict = (): void => {
    const margin = 16;
    const barsRect = bars.getBoundingClientRect();
    const panelRect = predictPanel.getBoundingClientRect();
    const top = Math.min(barsRect.top, panelRect.top);
    const bottom = Math.max(barsRect.bottom, panelRect.bottom);
    const height = bottom - top;
    const viewHeight = window.innerHeight;
    const idealTop = height + margin * 2 <= viewHeight ? (viewHeight - height) / 2 : margin;
    const delta = top - idealTop;
    if (Math.abs(delta) < 1) return;
    window.scrollBy({ top: delta, left: 0 });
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
      bars.replaceChildren();
      code.setLine(null);
      message.textContent = "";
      renderPredict();
      return;
    }

    error.hidden = true;
    error.textContent = "";
    progress.textContent = `Step ${playback.index + 1} of ${playback.length}`;
    message.textContent = current.message;
    code.setLine(current.line);
    const { min, max } = rangeOf(current.values);
    bars.replaceChildren(
      ...current.values.map((value, index) => renderBar(current, value, index, min, max)),
    );
    renderPredict();
  };

  const answer = (optionId: string): void => {
    if (!round || round.verdict) return;
    const correct = checkInsertionSortAnswer(round.question, optionId);
    attempts = recordPredictAttempt(attempts, playback.index, correct);
    round = {
      question: round.question,
      verdict: { chosenId: optionId, correct },
    };
    playback.next();
    render();
  };

  const requestAdvance = (): void => {
    if (!predictOn) {
      playback.next();
      return;
    }
    if (round && round.verdict === null) return;
    if (playback.length === 0 || playback.index >= playback.length - 1) return;
    const question = buildInsertionSortQuestion(
      steps,
      playback.index,
      createPredictRandom(playback.index + 1),
    );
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
    let values: number[];
    try {
      values = parseNumberList(valuesInput.value);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "Could not read the input.");
      return;
    }
    let nextSteps: InsertionSortStep[];
    try {
      nextSteps = insertionSortSteps(values);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "Insertion sort failed.");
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
    retreat();
  });
  play.addEventListener("click", () => {
    if (predictOn) return;
    if (playback.playing) playback.pause();
    else playback.play();
  });
  next.addEventListener("click", () => {
    requestAdvance();
  });
  predictInput.addEventListener("change", () => {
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
      retreat();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      requestAdvance();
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

function renderBar(
  step: InsertionSortStep,
  value: number,
  index: number,
  min: number,
  max: number,
): HTMLDivElement {
  const bar = document.createElement("div");
  bar.className = "bar";
  bar.setAttribute("role", "listitem");
  if (index < step.sortedPrefix && index !== step.keyIndex) bar.classList.add("in-prefix");
  if (index === step.sortedPrefix - 1 && step.sortedPrefix < step.values.length) {
    bar.classList.add("is-boundary");
  }
  if (step.action === "compare" && (index === step.left || index === step.right)) {
    bar.classList.add("is-compare");
  }
  if (step.action === "swap" && (index === step.left || index === step.right)) {
    bar.classList.add("is-swap");
  }

  const valueEl = document.createElement("span");
  valueEl.className = "value";
  valueEl.textContent = String(value);
  const column = document.createElement("span");
  column.className = "column";
  column.style.height = `${columnHeight(value, min, max)}px`;
  column.setAttribute("aria-hidden", "true");
  const indexEl = document.createElement("span");
  indexEl.className = "index";
  indexEl.textContent = String(index);
  bar.append(valueEl, column, indexEl);
  return bar;
}

function columnHeight(value: number, min: number, max: number): number {
  if (min === max) return 72;
  const ratio = (value - min) / (max - min);
  return Math.round(24 + ratio * 96);
}

function rangeOf(values: readonly number[]): { min: number; max: number } {
  let min = values[0] ?? 0;
  let max = min;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && target.type !== "checkbox";
}
