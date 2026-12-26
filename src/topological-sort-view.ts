import {
  TOPOLOGICAL_SORT_CODE,
  topologicalSortSteps,
  type TopologicalSortStep,
} from "./algorithms/topological-sort.ts";
import { createCodePanel } from "./code-panel.ts";
import { DEFAULT_DIRECTED_GRAPH, parseDirectedGraph } from "./parse-directed-graph.ts";
import { createPlayback } from "./playback.ts";
import { createPredictRandom, type PredictQuestion } from "./predict.ts";
import {
  emptyPredictAttempts,
  formatPredictScore,
  recordPredictAttempt,
  type PredictAttempt,
} from "./predict-score.ts";
import {
  GRAPH_NODE_RADIUS,
  topologicalSortFrame,
  topologicalSortGraphLabel,
  topologicalSortNodeLabel,
  topologicalSortResultLabel,
  type TopologicalSortFrame,
  type TopologicalSortMark,
} from "./topological-sort-layout.ts";
import {
  buildTopologicalSortQuestion,
  checkTopologicalSortAnswer,
} from "./topological-sort-predict.ts";

export { DEFAULT_DIRECTED_GRAPH, EXAMPLE_CYCLE_GRAPH } from "./parse-directed-graph.ts";

const PLAYBACK_SPEEDS = [
  { value: 0.5, label: "0.5×" },
  { value: 1, label: "1×" },
  { value: 2, label: "2×" },
  { value: 4, label: "4×" },
] as const;

const ARROW_ID = "topo-arrow";
const MARKED_ARROW_ID = "topo-arrow-marked";

interface PredictRound {
  readonly question: PredictQuestion;
  readonly verdict: { readonly chosenId: string; readonly correct: boolean } | null;
}

/** Mount the topological sort player. The returned function stops its timer and key handling. */
export function mountTopologicalSort(stage: HTMLElement): () => void {
  stage.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "Topological sort";
  const intro = document.createElement("p");
  intro.className = "intro";
  intro.textContent =
    'Kahn\'s algorithm orders a directed graph so every edge points forward. It counts each node\'s in-degree, then repeatedly takes a node whose remaining in-degree is 0, appends that node to the order, and decrements each outgoing neighbor. A neighbor joins the ready queue when its in-degree reaches 0. If the queue empties before every node is ordered, the remaining nodes form a cycle. List the nodes on the first line, then write edges such as "A -> B". To see a cycle, use "A, B, C" and "A -> B, B -> C, C -> A".';

  const form = document.createElement("form");
  form.className = "controls";
  const graphLabel = area("Graph", "graph", DEFAULT_DIRECTED_GRAPH);
  const graphInput = graphLabel.querySelector("textarea");
  if (!graphInput) {
    throw new Error("Missing topological sort input");
  }
  const runButton = document.createElement("button");
  runButton.type = "submit";
  runButton.textContent = "Run";
  form.append(graphLabel, runButton);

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
  scene.className = "topo-scene";
  const canvas = document.createElement("div");
  canvas.className = "topo-canvas";
  canvas.setAttribute("role", "group");
  const result = document.createElement("p");
  result.className = "topo-result";
  scene.append(canvas, result);

  const lists = document.createElement("div");
  lists.className = "topo-lists";
  const queueSection = listSection("queue, front to back");
  const orderSection = listSection("order");
  lists.append(queueSection.section, orderSection.section);

  const legend = document.createElement("ul");
  legend.className = "legend";
  legend.append(
    legendItem("is-ready", "ready"),
    legendItem("is-current", "current"),
    legendItem("is-source", "just dequeued"),
    legendItem("is-ordered", "in the order"),
    legendItem("is-cycle", "cycle"),
  );

  const code = createCodePanel(TOPOLOGICAL_SORT_CODE);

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
    lists,
    legend,
    predictPanel,
    code.element,
    message,
  );

  let steps: TopologicalSortStep[] = [];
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
      canvas.classList.remove("is-cycle", "is-empty");
      canvas.setAttribute("aria-label", "Directed graph");
      canvas.style.width = "";
      canvas.style.height = "";
      canvas.replaceChildren();
      result.textContent = "";
      result.classList.remove("is-cycle");
      queueSection.list.classList.remove("is-empty");
      queueSection.list.setAttribute("aria-label", "Ready queue");
      queueSection.list.replaceChildren();
      orderSection.list.classList.remove("is-empty", "is-cycle");
      orderSection.list.setAttribute("aria-label", "Topological order");
      orderSection.list.replaceChildren();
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
    const frame = topologicalSortFrame(current);
    canvas.classList.toggle("is-cycle", frame.cycle);
    canvas.classList.toggle("is-empty", frame.empty);
    canvas.setAttribute("aria-label", topologicalSortGraphLabel(frame));
    if (frame.empty) {
      canvas.style.width = "";
      canvas.style.height = "";
    } else {
      canvas.style.width = `${frame.width}px`;
      canvas.style.height = `${frame.height}px`;
    }
    canvas.replaceChildren(...renderFrame(frame));
    result.classList.toggle("is-cycle", frame.cycle);
    result.textContent = topologicalSortResultLabel(current);
    renderQueue(queueSection.list, frame);
    renderOrder(orderSection.list, frame);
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

  /** Keep the graph and the question on screen together. */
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
    const correct = checkTopologicalSortAnswer(round.question, optionId);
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
    const question = buildTopologicalSortQuestion(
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
    let nextSteps: TopologicalSortStep[];
    try {
      const parsed = parseDirectedGraph(graphInput.value);
      nextSteps = topologicalSortSteps(parsed.nodes, parsed.edges);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "The topological sort failed.");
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

function listSection(captionText: string): { section: HTMLElement; list: HTMLElement } {
  const section = document.createElement("div");
  section.className = "topo-list";
  const caption = document.createElement("p");
  caption.className = "topo-caption";
  caption.textContent = captionText;
  const list = document.createElement("div");
  list.className = "topo-row";
  list.setAttribute("role", "list");
  section.append(caption, list);
  return { section, list };
}

function legendItem(kind: string, text: string): HTMLLIElement {
  const item = document.createElement("li");
  const swatch = document.createElement("span");
  swatch.className = `swatch ${kind}`;
  swatch.setAttribute("aria-hidden", "true");
  item.append(swatch, document.createTextNode(text));
  return item;
}

function renderFrame(frame: TopologicalSortFrame): Node[] {
  if (frame.empty) {
    const empty = document.createElement("p");
    empty.className = "topo-empty";
    empty.textContent = "empty";
    return [empty];
  }

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "topo-edges");
  svg.setAttribute("width", String(frame.width));
  svg.setAttribute("height", String(frame.height));
  svg.setAttribute("viewBox", `0 0 ${frame.width} ${frame.height}`);
  svg.setAttribute("aria-hidden", "true");
  svg.append(arrowMarkers());
  for (const edge of frame.edges) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", String(edge.x1));
    line.setAttribute("y1", String(edge.y1));
    line.setAttribute("x2", String(edge.x2));
    line.setAttribute("y2", String(edge.y2));
    line.setAttribute("class", edge.marked ? "topo-edge is-marked" : "topo-edge");
    line.setAttribute("marker-end", edge.marked ? `url(#${MARKED_ARROW_ID})` : `url(#${ARROW_ID})`);
    svg.append(line);
  }

  const nodes = frame.nodes.map((node) => {
    const element = document.createElement("div");
    const mark = markClass(node.mark);
    element.className = mark === "" ? "topo-node" : `topo-node ${mark}`;
    element.setAttribute("aria-label", topologicalSortNodeLabel(node.node, node.inDegree, node.mark));
    element.style.left = `${node.x}px`;
    element.style.top = `${node.y}px`;
    element.style.width = `${GRAPH_NODE_RADIUS * 2}px`;
    element.style.height = `${GRAPH_NODE_RADIUS * 2}px`;
    element.style.marginLeft = `${-GRAPH_NODE_RADIUS}px`;
    element.style.marginTop = `${-GRAPH_NODE_RADIUS}px`;
    const name = document.createElement("span");
    name.className = "topo-name";
    name.textContent = node.node;
    const degree = document.createElement("span");
    degree.className = "topo-degree";
    degree.textContent = String(node.inDegree);
    element.append(name, degree);
    return element;
  });

  return [svg, ...nodes];
}

function arrowMarkers(): SVGDefsElement {
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  defs.append(arrowMarker(ARROW_ID, "topo-arrow"), arrowMarker(MARKED_ARROW_ID, "topo-arrow is-marked"));
  return defs;
}

function arrowMarker(id: string, className: string): SVGMarkerElement {
  const marker = document.createElementNS("http://www.w3.org/2000/svg", "marker");
  marker.setAttribute("id", id);
  marker.setAttribute("viewBox", "0 0 10 10");
  marker.setAttribute("refX", "9");
  marker.setAttribute("refY", "5");
  marker.setAttribute("markerWidth", "7");
  marker.setAttribute("markerHeight", "7");
  marker.setAttribute("orient", "auto-start-reverse");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
  path.setAttribute("class", className);
  marker.append(path);
  return marker;
}

function renderQueue(list: HTMLElement, frame: TopologicalSortFrame): void {
  const empty = frame.queue.length === 0;
  list.classList.toggle("is-empty", empty);
  list.setAttribute("aria-label", empty ? "Empty ready queue" : "Ready queue, front to back");
  if (empty) {
    const label = document.createElement("p");
    label.className = "topo-empty";
    label.textContent = "empty";
    list.replaceChildren(label);
    return;
  }
  list.replaceChildren(
    ...frame.queue.map((node, index) => {
      const cell = document.createElement("div");
      cell.className = index === 0 ? "topo-chip is-front" : "topo-chip";
      cell.setAttribute("role", "listitem");
      cell.textContent = node;
      return cell;
    }),
  );
}

function renderOrder(list: HTMLElement, frame: TopologicalSortFrame): void {
  const empty = frame.order.length === 0;
  list.classList.toggle("is-empty", empty);
  list.classList.toggle("is-cycle", frame.cycle);
  list.setAttribute(
    "aria-label",
    frame.cycle
      ? empty
        ? "Empty order, cycle"
        : "Topological order so far, cycle"
      : empty
        ? "Empty topological order"
        : "Topological order",
  );
  if (empty) {
    const label = document.createElement("p");
    label.className = "topo-empty";
    label.textContent = frame.cycle ? "cycle" : "empty";
    list.replaceChildren(label);
    return;
  }
  const chips = frame.order.map((node) => {
    const cell = document.createElement("div");
    cell.className = "topo-chip is-ordered";
    cell.setAttribute("role", "listitem");
    cell.textContent = node;
    return cell;
  });
  if (frame.cycle) {
    const leftover = document.createElement("p");
    leftover.className = "topo-cycle-note";
    leftover.textContent = `cycle: ${frame.remaining.join(", ")}`;
    list.replaceChildren(...chips, leftover);
    return;
  }
  list.replaceChildren(...chips);
}

function markClass(mark: TopologicalSortMark | null): string {
  switch (mark) {
    case null:
      return "";
    case "ready":
      return "is-ready";
    case "ordered":
      return "is-ordered";
    case "current":
      return "is-current";
    case "source":
      return "is-source";
    case "cycle":
      return "is-cycle";
    default: {
      const unexpected: never = mark;
      throw new Error(`Unexpected topological sort mark: ${String(unexpected)}`);
    }
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && target.type !== "checkbox";
}
