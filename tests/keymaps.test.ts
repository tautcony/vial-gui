import { describe, expect, it } from "vitest";
import { createKeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap, KeycodeDisplay, qwertyKeymap, validateKeymapOverrides } from "../src/core/keymaps";

describe("locale keymap display overrides", () => {
  const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });

  it("falls back to QWERTY labels when no override is selected", () => {
    const display = new KeycodeDisplay(registry, qwertyKeymap);
    expect(display.getLabel("KC_Y")).toBe("Y");
    expect(display.codeIsOverridden("KC_Y")).toBe(false);
  });

  it("uses representative German QWERTZ overrides", () => {
    const display = new KeycodeDisplay(registry, germanKeymap);
    expect(display.getLabel("KC_Y")).toBe("Z");
    expect(display.getLabel("KC_Z")).toBe("Y");
    expect(display.getLabel("KC_MINUS")).toBe("?\n\u00df");
    expect(display.codeIsOverridden("KC_Y")).toBe(true);
  });

  it("applies locale overrides to masked inner key labels", () => {
    const display = new KeycodeDisplay(registry, germanKeymap);
    expect(display.getLabel("LSFT(KC_Y)")).toBe("LSft\n(kc)");
    expect(display.getMaskLabel("LSFT(KC_Y)")).toBe("Z");
  });

  it("validates override qmk ids against the registry", () => {
    expect(() => validateKeymapOverrides(registry)).not.toThrow();
    expect(() =>
      validateKeymapOverrides(registry, [{ name: "bad", override: { KC_DOES_NOT_EXIST: "bad" } }]),
    ).toThrow("KC_DOES_NOT_EXIST");
  });
});
