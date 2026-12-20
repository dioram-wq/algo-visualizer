import {
  LINKED_LIST_CODE,
  linkedListSteps,
  type LinkedListOperation,
  type LinkedListStep,
} from "./algorithms/linked-list.ts";
import { createCodePanel } from "./code-panel.ts";
import { parseNumberList } from "./parse-numbers.ts";
import { parseLinkedListOperations } from "./parse-linked-list-ops.ts";
import { createPlayback } from "./playback.ts";
import { buildLinkedListQuestion, checkLinkedListAnswer } from "./linked-list-predict.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  emptyPredictAttempts,
  formatPredictScore,
  recordPredictAttempt,
  type PredictAttempt,
} from "./predict-score.ts";

const DEFAULT_START = "";
const DEFAULT_OPERATIONS =
  "insert-head 4, insert-tail 9, insert-head 1, search 9, search 7, delete 1, delete 9, delete 4";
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

/** Mount the linked list player. The returned function stops its timer and key handling. */
export function mountLinkedList(stage: HTMLElement): () => void {
  stage.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "Linked list";
  const intro = document.createElement("p");
  intro.className = "intro";
  intro.textContent =
    "A linked list chains nodes from the head to the tail. Insert-head adds a value at the head, insert-tail adds one at the tail, search walks until it finds a value, and delete removes the first match. Leave the start blank for an empty list, or list values from head to tail. Search or delete of a missing value leaves the list unchanged.";

  const form = document.createElement("form");
  form.className = "controls";
  const operationsLabel = field("Operations", "operations", DEFAULT_OPERATIONS);
  const startLabel = field("Start, head to tail", "start", DEFAULT_START);
  const operationsInput = operationsLabel.querySelector("input");
  const startInput = startLabel.querySelector("input");
  if (!operationsInput || !startInput) {
    throw new Error("Missing linked list inputs");
  }
  operationsInput.spellcheck = false;
  operationsInput.autocomplete = "off";
  startInput.spellcheck = false;
  startInput.autocomplete = "off";
  const runButton = document.createElement("button");
  runButton.type = "submit";
  runButton.textContent = "Run";
  form.append(operationsLabel, startLabel, runButton);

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

  const scene = document.createElement("div");
  scene.className = "linked-list-scene";
  const line = document.createElement("div");
  line.className = "linked-list-line";
  const headCaption = document.createElement("p");
  headCaption.className = "linked-list-caption";
  headCaption.textContent = "head";
  const list = document.createElement("div");
  list.className = "linked-list";
  list.setAttribute("role", "list");
  line.append(headCaption, list);
  const result = document.createElement("p");
  result.className = "linked-list-result";
  scene.append(line, result);

  const legend = document.createElement("ul");
  legend.className = "legend";
  legend.append(
    legendItem("is-head", "head"),
    legendItem("is-new", "inserted"),
    legendItem("is-match", "found"),
    legendItem("is-missing", "missing"),
  );

  const code = createCodePanel(LINKED_LIST_CODE);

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
    scene,
    legend,
    predictPanel,
    code.element,
    message,
  );

  let steps: LinkedListStep[] = [];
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
      list.classList.remove("is-missing", "is-empty");
      list.setAttribute("aria-label", "Linked list");
      list.replaceChildren();
      result.textContent = "";
      result.classList.remove("is-missing");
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
    const missing = current.action === "not-found";
    const empty = current.values.length === 0;
    list.classList.toggle("is-missing", missing);
    list.classList.toggle("is-empty", empty);
    list.setAttribute("aria-label", listLabel(empty, missing));
    list.replaceChildren(...renderNodes(current));
    result.classList.toggle("is-missing", missing);
    result.textContent = resultLabel(current);
    renderPredict();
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

  /** Keep the list and the question on screen together. */
  const revealPredict = (): void => {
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
    if (!round || round.verdict) return;
    const correct = checkLinkedListAnswer(round.question, optionId);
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
    const question = buildLinkedListQuestion(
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
    let initial: number[];
    let operations: LinkedListOperation[];
    try {
      initial = parseNumberList(startInput.value);
      operations = parseLinkedListOperations(operationsInput.value);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "Could not read the input.");
      return;
    }
    let nextSteps: LinkedListStep[];
    try {
      nextSteps = linkedListSteps(operations, initial);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "The linked list trace failed.");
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

function listLabel(empty: boolean, missing: boolean): string {
  if (empty && missing) return "Empty list, value not found";
  if (empty) return "Empty list";
  if (missing) return "Linked list, head to tail, value not found";
  return "Linked list, head to tail";
}

function renderNodes(current: LinkedListStep): HTMLElement[] {
  if (current.values.length === 0) {
    const empty = document.createElement("p");
    empty.className = "linked-empty";
    empty.textContent = current.action === "not-found" ? "not found" : "empty";
    return [empty];
  }

  const nodes: HTMLElement[] = [];
  current.values.forEach((value, index) => {
    if (index > 0) nodes.push(arrow());
    const node = document.createElement("div");
    node.className = "linked-node";
    node.setAttribute("role", "listitem");
    if (index === 0) node.classList.add("is-head");
    if (
      (current.action === "insert-head" || current.action === "insert-tail") &&
      current.index === index
    ) {
      node.classList.add("is-new");
    }
    if (current.action === "search" && current.index === index) {
      node.classList.add("is-match");
    }
    node.textContent = String(value);
    nodes.push(node);
  });
  nodes.push(arrow());
  const terminator = document.createElement("span");
  terminator.className = "linked-null";
  terminator.setAttribute("aria-hidden", "true");
  terminator.textContent = "null";
  nodes.push(terminator);
  return nodes;
}

function arrow(): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "linked-arrow";
  span.setAttribute("aria-hidden", "true");
  span.textContent = "→";
  return span;
}

function resultLabel(current: LinkedListStep): string {
  switch (current.action) {
    case "start":
      return "";
    case "insert-head":
      return current.value === null ? "" : `inserted ${current.value} at the head`;
    case "insert-tail":
      return current.value === null ? "" : `inserted ${current.value} at the tail`;
    case "search":
      return current.value === null ? "" : `found ${current.value}`;
    case "delete":
      return current.value === null ? "" : `deleted ${current.value}`;
    case "not-found":
      return current.operation?.op === "search" ? "search missed" : "delete missed";
    default: {
      const unexpected: never = current.action;
      throw new Error(`Unexpected linked list action: ${String(unexpected)}`);
    }
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}
