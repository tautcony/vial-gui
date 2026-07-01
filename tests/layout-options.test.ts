import { describe, expect, it } from "vitest";

import {
  bitLength,
  createLayoutChoices,
  getLayoutChoiceValue,
  packLayoutChoice,
  packLayoutOptions,
  unpackLayoutOptions,
  type LayoutChoice
} from "../src/core/layout/options";

describe("layout option packing", () => {
  it("matches Python bit_length for select option widths", () => {
    expect(bitLength(0)).toBe(0);
    expect(bitLength(1)).toBe(1);
    expect(bitLength(2)).toBe(2);
    expect(bitLength(3)).toBe(2);
    expect(bitLength(4)).toBe(3);
  });

  it("rejects invalid bit lengths", () => {
    expect(() => bitLength(-1)).toThrow(RangeError);
    expect(() => bitLength(1.5)).toThrow(RangeError);
  });

  it("packs booleans and selects as a forward bitstring", () => {
    const choices: LayoutChoice[] = [
      { type: "boolean", label: "ISO Enter", choice: true },
      { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 2 },
      { type: "boolean", label: "Split backspace", choice: false },
      { type: "select", label: "Encoder", options: ["None", "Left", "Right", "Both"], choice: 3 }
    ];

    expect(choices.map((choice) => packLayoutChoice(choice))).toEqual(["1", "10", "0", "11"]);
    expect(packLayoutOptions(choices)).toBe(Number.parseInt("110011", 2));
  });

  it("unpacks from low bits in reverse choice order like VIA", () => {
    const choices: LayoutChoice[] = [
      { type: "boolean", label: "ISO Enter", choice: false },
      { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 0 },
      { type: "boolean", label: "Split backspace", choice: false },
      { type: "select", label: "Encoder", options: ["None", "Left", "Right", "Both"], choice: 0 }
    ];

    unpackLayoutOptions(choices, Number.parseInt("110011", 2));

    expect(choices).toEqual([
      { type: "boolean", label: "ISO Enter", choice: true },
      { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 2 },
      { type: "boolean", label: "Split backspace", choice: false },
      { type: "select", label: "Encoder", options: ["None", "Left", "Right", "Both"], choice: 3 }
    ]);
  });

  it("creates choices from Python layout label definitions and applies packed values", () => {
    const choices = createLayoutChoices(
      ["Split backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"], "ISO Enter"],
      Number.parseInt("011", 2)
    );

    expect(choices).toEqual([
      { type: "boolean", label: "Split backspace", choice: false },
      { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 1 },
      { type: "boolean", label: "ISO Enter", choice: true }
    ]);
    expect(choices.map((choice) => getLayoutChoiceValue(choice))).toEqual([0, 1, 1]);
    expect(packLayoutOptions(choices)).toBe(Number.parseInt("011", 2));
  });

  it("matches Python empty choice behavior", () => {
    expect(packLayoutOptions([])).toBe(0);
  });
});
