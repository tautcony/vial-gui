import { describe, expect, it } from "vitest";

import { VirtualKeyboard } from "../../src/test/fakes";
import { withFakeEditorFlowDriver } from "../../src/test/fakeEditorFlows";

describe("keymap and layout fake editor harness", () => {
  it("writes encoder keycodes by layer, index, direction, and QMK id", async () => {
    const keyboard = new VirtualKeyboard({ encoderCount: 2 });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      await driver.chooseEncoderKey(1, 0, 0, "KC_A");
      await driver.chooseEncoderKey(1, 0, 1, "KC_B");
      await driver.chooseEncoderKey(2, 1, 1, "LCTL(kc)");

      expect(keyboard.encoders[1]?.[0]).toEqual([0x0004, 0x0005]);
      expect(keyboard.encoders[2]?.[1]).toEqual([0, 0x0100]);
      expect(keyboard.encoders[0]?.[0]).toEqual([0, 0]);
    });
  });

  it("exports and restores the minimal fake .vil layout snapshot shape", async () => {
    const keyboard = new VirtualKeyboard({ encoderCount: 1 });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      await driver.setKeycode(0, 0, 0, 0x0004);
      await driver.setKeycode(1, 1, 1, 0x1234);
      await driver.setEncoderKeycode(0, 0, 0, 0x0005);
      await driver.setEncoderKeycode(0, 0, 1, 0x0006);
      await driver.setLayoutOptions(0x01020304);

      const snapshot = driver.exportFakeVilSnapshot();

      expect(Object.keys(snapshot).sort()).toEqual(["encoder_layout", "keymap", "layout", "layout_options"]);
      expect(snapshot.layout).toEqual([
        ["0,0", "0,1"],
        ["1,0", "1,1"]
      ]);
      expect(snapshot.keymap[0]?.[0]?.[0]).toBe(0x0004);
      expect(snapshot.keymap[1]?.[1]?.[1]).toBe(0x1234);
      expect(snapshot.encoder_layout[0]?.[0]).toEqual([0x0005, 0x0006]);
      expect(snapshot.layout_options).toBe(0x01020304);

      await driver.setKeycode(0, 0, 0, 0);
      await driver.setKeycode(1, 1, 1, 0);
      await driver.setEncoderKeycode(0, 0, 0, 0);
      await driver.setEncoderKeycode(0, 0, 1, 0);
      await driver.setLayoutOptions(0);

      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0);
      expect(keyboard.encoders[0]?.[0]).toEqual([0, 0]);
      expect(keyboard.layoutOptions).toBe(0);

      driver.restoreFakeVilSnapshot(snapshot);

      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x0004);
      expect(keyboard.keymap[1]?.[1]?.[1]).toBe(0x1234);
      expect(keyboard.encoders[0]?.[0]).toEqual([0x0005, 0x0006]);
      expect(keyboard.layoutOptions).toBe(0x01020304);

      snapshot.keymap[0]![0]![0] = 0;
      snapshot.encoder_layout[0]![0]![0] = 0;
      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x0004);
      expect(keyboard.encoders[0]?.[0]?.[0]).toBe(0x0005);
    });
  });

  it("creates layout choices, modifies them, packs them, and writes layout options", async () => {
    const keyboard = new VirtualKeyboard();

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const choices = driver.createLayoutChoices([
        "Split backspace",
        ["Bottom row", "ANSI", "Tsangan", "WKL"],
        "ISO Enter"
      ]);

      choices[0]!.choice = true;
      if (choices[1]!.type !== "select") {
        throw new Error("expected Bottom row to be a select layout choice");
      }
      choices[1]!.choice = 2;
      choices[2]!.choice = true;

      const packed = await driver.writeLayoutChoices(choices);

      expect(packed).toBe(Number.parseInt("1101", 2));
      expect(keyboard.layoutOptions).toBe(packed);
      expect(driver.createLayoutChoices(["Split backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"], "ISO Enter"])).toEqual(
        [
          { type: "boolean", label: "Split backspace", choice: true },
          { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 2 },
          { type: "boolean", label: "ISO Enter", choice: true }
        ]
      );
    });
  });
});
