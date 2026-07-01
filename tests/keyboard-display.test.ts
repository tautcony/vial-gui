import { describe, expect, it } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap, KeycodeDisplay } from "../src/core/keymaps";
import { resolveKeyboardKeyDisplay } from "../src/features/keyboard";

describe("keyboard display helpers", () => {
  const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });

  it("resolves a plain key label and tooltip from the registry display", () => {
    expect(resolveKeyboardKeyDisplay({ qmkId: "KC_ESCAPE", registry })).toEqual({
      outerLabel: "Esc",
      innerLabel: "",
      tooltip: "KC_ESCAPE",
      overridden: false,
    });
  });

  it("serializes numeric keycodes before resolving labels", () => {
    expect(resolveKeyboardKeyDisplay({ keycode: registry.resolve("KC_Y"), registry })?.outerLabel).toBe("Y");
  });

  it("resolves masked outer and inner labels", () => {
    expect(resolveKeyboardKeyDisplay({ qmkId: "LSFT(KC_A)", registry })).toMatchObject({
      outerLabel: "LSft\n(kc)",
      innerLabel: "A",
      tooltip: "LSFT(kc)",
      overridden: false,
    });
  });

  it("uses German QWERTZ overrides and marks overridden labels", () => {
    const display = new KeycodeDisplay(registry, germanKeymap);

    expect(resolveKeyboardKeyDisplay({ qmkId: "KC_Y", registry, display })).toMatchObject({
      outerLabel: "Z",
      innerLabel: "",
      overridden: true,
    });
    expect(resolveKeyboardKeyDisplay({ qmkId: "LSFT(KC_Y)", registry, display })).toMatchObject({
      outerLabel: "LSft\n(kc)",
      innerLabel: "Z",
      overridden: true,
    });
  });
});
