import { describe, expect, it } from "vitest";

import { VirtualKeyboard } from "../../src/test/fakes";
import { withFakeEditorFlowDriver } from "../../src/test/fakeEditorFlows";

describe("keymap and layout editor fake-device flows", () => {
  it("writes matrix keys, preserves masked wrappers, zooms, and redraws layers", async () => {
    const keyboard = new VirtualKeyboard();

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      driver.selectKey(0, 0);
      await driver.chooseKey("KC_A");

      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x0004);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_A");
      expect(driver.activeKeyIndex).toBe(1);

      await driver.chooseKey("LCTL(kc)");
      expect(keyboard.keymap[0]?.[0]?.[1]).toBe(0x0100);

      driver.selectMaskInner(0, 1);
      expect(driver.basicOnlyPickerVisible).toBe(true);
      await driver.chooseKey("KC_C");

      expect(keyboard.keymap[0]?.[0]?.[1]).toBe(0x0106);
      expect(driver.renderedKeyText(0, 1)).toBe("LCTL(KC_C)");
      expect(driver.activeMask).toBe(false);

      expect(driver.scale).toBe(1);
      expect(driver.zoomIn()).toBe(1.1);
      expect(driver.zoomIn()).toBe(1.2);
      expect(driver.zoomOut()).toBe(1.1);
      expect(driver.zoomOut()).toBe(1);

      driver.switchLayer(1);
      expect(driver.activeKeyIndex).toBeUndefined();
      expect(driver.activeMask).toBe(false);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_NO");

      driver.selectKey(0, 0);
      await driver.chooseKey("KC_B");

      expect(keyboard.keymap[1]?.[0]?.[0]).toBe(0x0005);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_B");

      driver.selectMaskInner(0, 0);
      driver.switchLayer(0);

      expect(driver.activeKeyIndex).toBeUndefined();
      expect(driver.activeMask).toBe(false);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_A");
      expect(driver.renderedKeyText(0, 1)).toBe("LCTL(KC_C)");
    });
  });

  it("writes encoders, saves and restores fake .vil snapshots, and writes packed layout choices", async () => {
    const keyboard = new VirtualKeyboard({ encoderCount: 2 });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      await driver.setKeycode(0, 0, 0, 0x0004);
      await driver.setKeycode(1, 1, 1, 0x001d);
      await driver.chooseEncoderKey(0, 0, 0, "KC_B");
      await driver.chooseEncoderKey(2, 1, 1, "KC_C");

      expect(keyboard.encoders[0]?.[0]).toEqual([0x0005, 0]);
      expect(keyboard.encoders[2]?.[1]).toEqual([0, 0x0006]);

      const choices = driver.createLayoutChoices([
        "Split backspace",
        ["Bottom row", "ANSI", "Tsangan", "WKL"],
        "ISO Enter"
      ]);

      choices[0]!.choice = true;
      if (choices[1]!.type !== "select") {
        throw new Error("expected Bottom row to be a select layout choice");
      }
      choices[1]!.choice = 1;
      choices[2]!.choice = true;

      const packed = await driver.writeLayoutChoices(choices);
      expect(packed).toBe(Number.parseInt("1011", 2));
      expect(keyboard.layoutOptions).toBe(packed);

      const snapshot = driver.exportFakeVilSnapshot();
      expect(snapshot.keymap[0]?.[0]?.[0]).toBe(0x0004);
      expect(snapshot.keymap[1]?.[1]?.[1]).toBe(0x001d);
      expect(snapshot.encoder_layout[0]?.[0]).toEqual([0x0005, 0]);
      expect(snapshot.encoder_layout[2]?.[1]).toEqual([0, 0x0006]);
      expect(snapshot.layout_options).toBe(Number.parseInt("1011", 2));

      await driver.setKeycode(0, 0, 0, 0);
      await driver.setKeycode(1, 1, 1, 0);
      await driver.setEncoderKeycode(0, 0, 0, 0);
      await driver.setEncoderKeycode(2, 1, 1, 0);
      await driver.setLayoutOptions(0);

      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0);
      expect(keyboard.keymap[1]?.[1]?.[1]).toBe(0);
      expect(keyboard.encoders[0]?.[0]).toEqual([0, 0]);
      expect(keyboard.encoders[2]?.[1]).toEqual([0, 0]);
      expect(keyboard.layoutOptions).toBe(0);

      driver.restoreFakeVilSnapshot(snapshot);

      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x0004);
      expect(keyboard.keymap[1]?.[1]?.[1]).toBe(0x001d);
      expect(keyboard.encoders[0]?.[0]).toEqual([0x0005, 0]);
      expect(keyboard.encoders[2]?.[1]).toEqual([0, 0x0006]);
      expect(keyboard.layoutOptions).toBe(Number.parseInt("1011", 2));

      const restoredChoices = driver.createLayoutChoices([
        "Split backspace",
        ["Bottom row", "ANSI", "Tsangan", "WKL"],
        "ISO Enter"
      ]);
      expect(restoredChoices).toEqual([
        { type: "boolean", label: "Split backspace", choice: true },
        { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 1 },
        { type: "boolean", label: "ISO Enter", choice: true }
      ]);
    });
  });
});
