import { describe, expect, it } from "vitest";
import { binarySearchSteps } from "./algorithms/binary-search.ts";
import {
  buildPredictQuestion,
  checkPredictAnswer,
  createPredictRandom,
  DEFAULT_PREDICT_OPTION_COUNT,
  DEFAULT_PREDICT_PROMPT,
  type PredictRandom,
} from "./predict.ts";

const KINDS = ["init", "less", "greater", "equal", "absent"] as const;

function questionFor(
  steps: readonly { kind: string }[],
  index: number,
  extra: { random?: PredictRandom; optionCount?: number; labels?: Readonly<Record<string, string>> } = {},
) {
  return buildPredictQuestion(steps, index, {
    kind: (step) => step.kind,
    kinds: KINDS,
    ...extra,
  });
}

describe("buildPredictQuestion", () => {
  it("always includes the correct next action and never repeats an option", () => {
    const steps = [
      { kind: "init" },
      { kind: "less" },
      { kind: "less" },
      { kind: "equal" },
    ];
    const question = buildPredictQuestion(steps, 0, {
      kind: (step) => step.kind,
      kinds: ["less", "less", "init", "greater", "equal", "absent", "absent"],
      labels: {
        less: "Drop the left side",
        greater: "Drop the right side",
        equal: "The midpoint matches",
        absent: "Report not found",
      },
      optionCount: 10,
    });

    expect(question).not.toBeNull();
    if (!question) return;
    const ids = question.options.map((option) => option.id);
    expect(question.correctId).toBe("less");
    expect(ids).toContain("less");
    expect(new Set(ids).size).toBe(ids.length);
    expect(question.prompt).toBe(DEFAULT_PREDICT_PROMPT);
    expect(question.options.find((option) => option.id === "less")?.label).toBe("Drop the left side");
    expect(question.options.find((option) => option.id === "init")?.label).toBe("init");
    expect(checkPredictAnswer(question, question.correctId)).toBe(true);
  });

  it("keeps the correct action when the catalog omits it", () => {
    const question = buildPredictQuestion([{ kind: "init" }, { kind: "equal" }], 0, {
      kind: (step) => step.kind,
      kinds: ["less", "greater"],
      optionCount: 4,
    });
    expect(question?.correctId).toBe("equal");
    expect(question?.options.map((option) => option.id)).toEqual(["equal", "less", "greater"]);
  });

  it("uses catalog order when no random source is given", () => {
    const question = questionFor(
      [
        { kind: "init" },
        { kind: "less" },
      ],
      0,
    );
    expect(question?.options).toHaveLength(DEFAULT_PREDICT_OPTION_COUNT);
    expect(question?.options.map((option) => option.id)).toEqual([
      "less",
      "init",
      "greater",
      "equal",
    ]);
  });

  it("repeats the same options for one seed and changes them for another", () => {
    const steps = [{ kind: "init" }, { kind: "less" }, { kind: "equal" }];
    const first = questionFor(steps, 0, { random: createPredictRandom(42) });
    const second = questionFor(steps, 0, { random: createPredictRandom(42) });
    const other = questionFor(steps, 0, { random: createPredictRandom(99) });

    expect(first).toEqual(second);
    expect(first?.options.map((option) => option.id)).not.toEqual(
      other?.options.map((option) => option.id),
    );
    for (const question of [first, second, other]) {
      expect(question).not.toBeNull();
      if (!question) continue;
      const ids = question.options.map((option) => option.id);
      expect(ids).toContain(question.correctId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("follows an injected random sequence", () => {
    const zeros = questionFor([{ kind: "init" }, { kind: "less" }], 0, {
      random: { next: () => 0 },
    });
    const stay = questionFor([{ kind: "init" }, { kind: "less" }], 0, {
      random: { next: () => 0.999 },
    });

    expect(zeros?.correctId).toBe("less");
    expect(zeros?.options.map((option) => option.id)).toEqual([
      "greater",
      "equal",
      "absent",
      "less",
    ]);
    expect(stay?.options.map((option) => option.id)).toEqual(["less", "init", "greater", "equal"]);
    expect(zeros?.options.map((option) => option.id)).not.toEqual(
      stay?.options.map((option) => option.id),
    );
  });

  it("asks nothing on the last step, past the end, or an empty list", () => {
    const steps = [{ kind: "init" }, { kind: "equal" }];
    const options = {
      kind: (step: { kind: string }) => step.kind,
      kinds: KINDS,
    };
    expect(buildPredictQuestion(steps, 1, options)).toBeNull();
    expect(buildPredictQuestion(steps, 2, options)).toBeNull();
    expect(buildPredictQuestion([], 0, options)).toBeNull();
    expect(buildPredictQuestion([{ kind: "only" }], 0, options)).toBeNull();
  });

  it("builds a question from binary search steps", () => {
    const steps = binarySearchSteps([1, 4, 9, 16], 16);
    const question = buildPredictQuestion(steps, 0, {
      kind: (step) => step.comparison,
      kinds: KINDS,
      labels: { less: "Drop the left side" },
      random: createPredictRandom(1),
    });
    expect(steps.map((step) => step.comparison)).toEqual(["init", "less", "less", "equal"]);
    expect(question?.correctId).toBe("less");
    expect(question?.options.some((option) => option.id === "less" && option.label === "Drop the left side")).toBe(
      true,
    );
    expect(question ? new Set(question.options.map((option) => option.id)).size : 0).toBe(
      question?.options.length,
    );
    expect(
      buildPredictQuestion(steps, steps.length - 1, {
        kind: (step) => step.comparison,
        kinds: KINDS,
      }),
    ).toBeNull();
  });

  it("rejects an index or option count that cannot name a step", () => {
    const steps = [{ kind: "init" }, { kind: "equal" }];
    expect(() => questionFor(steps, -1)).toThrow(RangeError);
    expect(() => questionFor(steps, 0.5)).toThrow(RangeError);
    expect(() => questionFor(steps, 0, { optionCount: 0 })).toThrow(RangeError);
  });
});

describe("checkPredictAnswer", () => {
  it("accepts only the correct offered option", () => {
    const question = questionFor(
      [
        { kind: "init" },
        { kind: "greater" },
      ],
      0,
    );
    expect(question).not.toBeNull();
    if (!question) return;
    const distractor = question.options.find((option) => option.id !== question.correctId);
    expect(distractor).toBeDefined();
    expect(checkPredictAnswer(question, question.correctId)).toBe(true);
    expect(checkPredictAnswer(question, distractor?.id ?? "")).toBe(false);
    expect(checkPredictAnswer(question, "missing")).toBe(false);
    expect(checkPredictAnswer(question, "")).toBe(false);
  });
});

describe("createPredictRandom", () => {
  it("repeats a seeded sequence of floats in [0, 1)", () => {
    const first = createPredictRandom(7);
    const second = createPredictRandom(7);
    const draws = [first.next(), first.next(), first.next()];
    expect(draws.every((value) => value >= 0 && value < 1)).toBe(true);
    expect([second.next(), second.next(), second.next()]).toEqual(draws);
    expect(createPredictRandom(8).next()).not.toBe(draws[0]);
    expect(() => createPredictRandom(Number.NaN)).toThrow(RangeError);
  });
});
