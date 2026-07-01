import { describe, expect, it } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap, KeycodeDisplay } from "../src/core/keymaps";
import { buildKeycodePickerModel, keycodePickerTabs } from "../src/features/keycodes";

describe("keycode picker model", () => {
  it("keeps all required tab definitions while hiding empty rendered tabs", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const tabNames = keycodePickerTabs.map((tab) => tab.name);

    expect(tabNames).toEqual([
      "Basic",
      "ISO/JIS",
      "Layers",
      "Quantum",
      "Backlight",
      "App/Media/Mouse",
      "MIDI",
      "Tap Dance",
      "User",
      "Macro",
    ]);
    expect(buildKeycodePickerModel({ registry }).map((tab) => tab.name)).not.toContain("MIDI");
  });

  it("applies filter predicates and hides tabs that become empty", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const model = buildKeycodePickerModel({
      registry,
      filter: (qmkId) => qmkId === "MO(1)",
    });

    expect(model).toHaveLength(1);
    expect(model[0]?.name).toBe("Layers");
    expect(model[0]?.items.map((item) => item.qmkId)).toEqual(["MO(1)"]);
  });

  it("exposes aliases as alternatives without duplicating the primary button", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const item = buildKeycodePickerModel({
      registry,
      filter: (qmkId) => qmkId === "KC_ESCAPE",
    })[0]?.items[0];

    expect(item?.qmkId).toBe("KC_ESCAPE");
    expect(item?.alternatives).toEqual([{ qmkId: "KC_ESC", value: registry.resolve("KC_ESCAPE") }]);
  });

  it("uses KeycodeDisplay labels so locale overrides are visible", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const display = new KeycodeDisplay(registry, germanKeymap);
    const item = buildKeycodePickerModel({
      registry,
      display,
      filter: (qmkId) => qmkId === "KC_Y",
    })[0]?.items[0];

    expect(item?.label).toBe("Z");
  });
});
