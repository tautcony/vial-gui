import { describe, expect, it } from "vitest";
import { decodeAnyKeycode } from "../src/core/anyKeycode";
import { createKeycodeRegistry, type KeycodeProtocol } from "../src/core/keycodes";

function registry(protocol: KeycodeProtocol) {
  return createKeycodeRegistry({ protocol, layers: 4, macroCount: 16, tapDanceCount: 0 });
}

describe("keycode registry", () => {
  it.each([
    [5, "KC_A", 0x0004],
    [5, "KC_B", 0x0005],
    [5, "KC_C", 0x0006],
    [5, "CMB_TOG", 0x5cf9],
    [6, "CMB_TOG", 0x7c52],
  ] as const)("resolves protocol %i keycode %s", (protocol, qmkId, expected) => {
    expect(registry(protocol).deserialize(qmkId)).toBe(expected);
  });

  it.each([5, 6] as const)("round-trips representative protocol %i ranges", (protocol) => {
    const keycodes = registry(protocol);
    const samples = [
      0x0000,
      0x0001,
      0x0004,
      0x0005,
      0x0006,
      0x0028,
      0x00e0,
      0x0104,
      0x0204,
      0x4004,
      keycodes.resolve("CMB_TOG"),
      keycodes.resolve("QK_BOOT"),
      0xa000,
      0xb100,
      0xc200,
      0xffff,
    ];
    for (const code of samples) {
      const serialized = keycodes.serialize(code);
      expect(keycodes.deserialize(serialized), `${code.toString(16)} -> ${serialized}`).toBe(code);
    }
  });

  it("serializes masked keycodes with outer and inner qmk ids", () => {
    const keycodes = registry(6);
    expect(keycodes.deserialize("LSFT(KC_A)")).toBe(0x0204);
    expect(keycodes.serialize(0x0204)).toBe("LSFT(KC_A)");
    expect(keycodes.label("LSFT(KC_A)")).toBe("LSft\n(kc)");
  });

  it("keeps integer passthrough and hex fallback semantics", () => {
    const keycodes = registry(6);
    expect(keycodes.deserialize(0x1234)).toBe(0x1234);
    expect(keycodes.serialize(0xabcd)).toBe("0xabcd");
    expect(keycodes.deserialize("not_a_keycode")).toBe(0);
  });

  it("supports aliases through direct deserialize and any-keycode names", () => {
    const keycodes = registry(6);
    expect(keycodes.deserialize("KC_ESC")).toBe(keycodes.resolve("KC_ESCAPE"));
    expect(keycodes.deserialize("RESET")).toBe(keycodes.resolve("QK_BOOT"));
    expect(keycodes.deserialize("KC_TRANSPARENT")).toBe(keycodes.resolve("KC_TRNS"));
  });
});

describe("any-keycode parser", () => {
  it.each([5, 6] as const)("parses functions and operators without eval for protocol %i", (protocol) => {
    const keycodes = registry(protocol);
    expect(decodeAnyKeycode("KC_A | KC_B ^ KC_C & 0x0f", keycodes)).toBe(0x07);
    expect(decodeAnyKeycode("LSFT(KC_A)", keycodes)).toBe(keycodes.resolve("QK_LSFT") | 0x04);
    expect(decodeAnyKeycode("LT0(KC_A)", keycodes)).toBe(keycodes.resolve("QK_LAYER_TAP") | 0x04);
    expect(decodeAnyKeycode("LT(2, KC_B)", keycodes)).toBe(keycodes.resolve("QK_LAYER_TAP") | 0x0200 | 0x05);
  });

  it("rejects unsupported syntax instead of executing JavaScript", () => {
    const keycodes = registry(6);
    expect(() => decodeAnyKeycode("globalThis.process.exit()", keycodes)).toThrow();
    expect(() => decodeAnyKeycode("KC_A + KC_B", keycodes)).toThrow();
  });
});
