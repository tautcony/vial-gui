import { describe, expect, it } from "vitest";

import {
  parseVilLayoutPayload,
  serializeVilLayoutPayload,
  validateVilLayoutPayload,
  type VilLayoutPayload,
} from "../src/features/keymap";

function payload(overrides: Partial<VilLayoutPayload> = {}): VilLayoutPayload {
  return {
    version: 1,
    uid: "keyboard-uid",
    layout: [[["0,0"]]],
    keymap: [[[4, 5]]],
    encoder_layout: [[[6, 7]]],
    layout_options: 3,
    ...overrides,
  };
}

describe(".vil keymap layout files", () => {
  it("serializes and parses the supported layout snapshot shape", () => {
    const source = payload();
    const serialized = serializeVilLayoutPayload(source);
    const parsed = parseVilLayoutPayload(serialized);

    expect(parsed).toEqual(source);
  });

  it("accepts extra fields while validating core editor-owned data", () => {
    const parsed = parseVilLayoutPayload(
      JSON.stringify({
        ...payload(),
        macro: [{ keys: [4, 5] }],
        settings: { "1": 42 },
      }),
    );

    expect(parsed.macro).toEqual([{ keys: [4, 5] }]);
    expect(parsed.settings).toEqual({ "1": 42 });
    expect(parsed.keymap).toEqual([[[4, 5]]]);
  });

  it("throws clear errors for invalid JSON and invalid shapes", () => {
    expect(() => parseVilLayoutPayload("{")).toThrow("Invalid .vil JSON");
    expect(() => validateVilLayoutPayload({ ...payload(), keymap: [["KC_A"]] })).toThrow(
      "keymap must be a 3D numeric array",
    );
    expect(() => validateVilLayoutPayload({ ...payload(), layout_options: "1" })).toThrow(
      "layout_options must be an integer",
    );
  });
});
