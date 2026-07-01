import { describe, expect, it } from "vitest";

import {
  CMD_VIA_LIGHTING_GET_VALUE,
  QMK_BACKLIGHT_BRIGHTNESS,
  QMK_BACKLIGHT_EFFECT,
  QMK_RGBLIGHT_BRIGHTNESS,
  QMK_RGBLIGHT_COLOR,
  QMK_RGBLIGHT_EFFECT,
  QMK_RGBLIGHT_EFFECT_SPEED
} from "../../src/core/protocol/constants";
import { packAltRepeatKeyOptions, packKeyOverrideOptions } from "../../src/core/protocol/dynamicEntries";
import type { AltRepeatKeyOptions, KeyOverrideOptions } from "../../src/core/protocol/dynamicEntries";
import { VirtualKeyboard } from "../../src/test/fakes";
import { withFakeEditorFlowDriver } from "../../src/test/fakeEditorFlows";

describe("protocol-backed editor fake-device user flows", () => {
  it("loads, edits, saves, and reverts macro buffers against the fake device", async () => {
    const keyboard = new VirtualKeyboard({ macroCount: 2, macroBufferSize: 96 });
    keyboard.macroBuffer.set(Uint8Array.of(1, 2, 3, 4), 12);

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const macros = driver.createMacroEditor();

      expect(await macros.count()).toBe(2);
      expect(await macros.bufferSize()).toBe(96);
      const saved = await macros.readBuffer(0, 28);

      await macros.writeBuffer(12, Uint8Array.of(9, 8, 7, 6));
      expect(await macros.readBuffer(12, 4)).toEqual(Uint8Array.of(9, 8, 7, 6));
      expect(keyboard.macroBuffer.slice(12, 16)).toEqual(Uint8Array.of(9, 8, 7, 6));

      await macros.writeBuffer(0, saved);
      expect(keyboard.macroBuffer.slice(12, 16)).toEqual(Uint8Array.of(1, 2, 3, 4));
    });
  });

  it("writes tap dance keys immediately and saves or reverts timeout edits", async () => {
    const keyboard = new VirtualKeyboard({ tapDance: [[0, 0x0106, 0, 0, 500]] });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const tapDance = driver.createTapDanceEditor(0);

      expect(await tapDance.renderedLabels()).toEqual(["KC_NO", "LCTL(KC_C)", "KC_NO", "KC_NO"]);
      await tapDance.selectSlot(0);
      await tapDance.chooseKey("KC_A");
      expect(keyboard.tapDance[0]).toEqual([4, 0x0106, 0, 0, 500]);

      tapDance.setTimeout(123);
      expect(tapDance.saveEnabled).toBe(true);
      expect(keyboard.tapDance[0]).toEqual([4, 0x0106, 0, 0, 500]);
      tapDance.revert();
      expect(tapDance.timeout).toBe(500);
      expect(tapDance.saveEnabled).toBe(false);

      tapDance.setTimeout(250);
      await tapDance.save();
      expect(keyboard.tapDance[0]).toEqual([4, 0x0106, 0, 0, 250]);
      expect(tapDance.saveEnabled).toBe(false);
    });
  });

  it("writes combo entries immediately per slot against the fake device", async () => {
    const keyboard = new VirtualKeyboard({ combos: [[0, 0x0106, 0, 0, 0]] });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const combo = driver.createComboEditor(0);

      expect(await combo.renderedLabels()).toEqual(["KC_NO", "LCTL(KC_C)", "KC_NO", "KC_NO", "KC_NO"]);
      await combo.selectSlot(0);
      await combo.chooseKey("KC_A");
      expect(keyboard.combos[0]).toEqual([4, 0x0106, 0, 0, 0]);

      await combo.selectSlot(3);
      await combo.chooseKey("LSFT(kc)");
      await combo.chooseMaskInner("KC_D");
      expect(keyboard.combos[0]).toEqual([4, 0x0106, 0, 0x0207, 0]);
      expect(await combo.renderedLabels()).toEqual(["KC_A", "LCTL(KC_C)", "KC_NO", "LSFT(KC_D)", "KC_NO"]);
    });
  });

  it("writes key override key, mod, layer, and option fields against the fake device", async () => {
    const keyboard = new VirtualKeyboard({
      keyOverrides: [
        {
          trigger: 0,
          replacement: 0,
          layers: 0,
          triggerMods: 0,
          negativeModMask: 0,
          suppressedMods: 0,
          options: 0
        }
      ]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const keyOverride = driver.createKeyOverrideEditor(0);
      const options: KeyOverrideOptions = {
        activationTriggerDown: true,
        activationRequiredModDown: true,
        activationNegativeModUp: false,
        oneMod: true,
        noReregisterTrigger: false,
        noUnregisterOnOtherKeyDown: true,
        enabled: true
      };

      await keyOverride.chooseTriggerKey("KC_A");
      await keyOverride.chooseReplacementKey("KC_B");
      const next = await keyOverride.update({
        layers: 0b0101,
        triggerMods: 0b0011,
        negativeModMask: 0b0100,
        suppressedMods: 0b1000,
        options
      });

      expect(next).toMatchObject({ trigger: 4, replacement: 5, layers: 0b0101 });
      expect(keyboard.keyOverrides[0]).toMatchObject({
        trigger: 4,
        replacement: 5,
        layers: 0b0101,
        triggerMods: 0b0011,
        negativeModMask: 0b0100,
        suppressedMods: 0b1000
      });
      expect(packKeyOverrideOptions(keyboard.keyOverrides[0]!.options as KeyOverrideOptions)).toBe(
        packKeyOverrideOptions(options)
      );
    });
  });

  it("writes alt repeat key, alternate key, mod, and option fields against the fake device", async () => {
    const keyboard = new VirtualKeyboard({
      altRepeatKeys: [{ keycode: 0, altKeycode: 0, allowedMods: 0, options: 0 }]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const altRepeat = driver.createAltRepeatEditor(0);
      const options: AltRepeatKeyOptions = {
        defaultToThisAltKey: true,
        bidirectional: true,
        ignoreModHandedness: false,
        enabled: true
      };

      await altRepeat.chooseKey("KC_C");
      await altRepeat.chooseAltKey("KC_D");
      const next = await altRepeat.update({ allowedMods: 0b1010, options });

      expect(next).toMatchObject({ keycode: 6, altKeycode: 7, allowedMods: 0b1010 });
      expect(keyboard.altRepeatKeys[0]).toMatchObject({ keycode: 6, altKeycode: 7, allowedMods: 0b1010 });
      expect(packAltRepeatKeyOptions(keyboard.altRepeatKeys[0]!.options as AltRepeatKeyOptions)).toBe(
        packAltRepeatKeyOptions(options)
      );
    });
  });

  it("queries, gets, sets, and resets QMK settings through the fake device", async () => {
    const keyboard = new VirtualKeyboard();
    keyboard.qmkSettings.set(2, Uint8Array.of(0x01, 0x02));
    keyboard.qmkSettings.set(9, Uint8Array.of(0x09));

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const qmkSettings = driver.createQmkSettingsEditor();

      expect(await qmkSettings.querySupported(0)).toEqual([2, 9]);
      expect((await qmkSettings.get(2))?.slice(0, 2)).toEqual(Uint8Array.of(0x01, 0x02));
      await qmkSettings.set(4, Uint8Array.of(0xab, 0xcd));
      expect(await qmkSettings.querySupported(2)).toEqual([4, 9]);
      expect((await qmkSettings.get(4))?.slice(0, 2)).toEqual(Uint8Array.of(0xab, 0xcd));
      await qmkSettings.reset();
      expect(await qmkSettings.querySupported(0)).toEqual([]);
    });
  });

  it("sets and saves rgblight, backlight, and VialRGB lighting through the fake device", async () => {
    const keyboard = new VirtualKeyboard();

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const lighting = driver.createLightingEditor();

      await lighting.setRgbLightBrightness(201);
      await lighting.setRgbLightEffect(3);
      await lighting.setRgbLightEffectSpeed(77);
      await lighting.setRgbLightColor(11, 22);
      await lighting.setBacklightBrightness(123);
      await lighting.setBacklightEffect(1);
      await lighting.setVialRgbMode(2, 99, [33, 44, 55]);
      await lighting.save();

      expect(keyboard.lighting).toEqual({
        rgblightBrightness: 201,
        rgblightEffect: 3,
        rgblightEffectSpeed: 77,
        rgblightColor: [11, 22],
        backlightBrightness: 123,
        backlightEffect: 1
      });
      expect(keyboard.vialRgb).toMatchObject({ mode: 2, speed: 99, hsv: [33, 44, 55] });
      expect((await lighting.getValue(QMK_RGBLIGHT_BRIGHTNESS)).slice(0, 3)).toEqual(
        Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_BRIGHTNESS, 201)
      );
      expect((await lighting.getValue(QMK_RGBLIGHT_EFFECT)).slice(0, 3)).toEqual(
        Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_EFFECT, 3)
      );
      expect((await lighting.getValue(QMK_RGBLIGHT_EFFECT_SPEED)).slice(0, 3)).toEqual(
        Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_EFFECT_SPEED, 77)
      );
      expect((await lighting.getValue(QMK_RGBLIGHT_COLOR)).slice(0, 4)).toEqual(
        Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_COLOR, 11, 22)
      );
      expect((await lighting.getValue(QMK_BACKLIGHT_BRIGHTNESS)).slice(0, 3)).toEqual(
        Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_BACKLIGHT_BRIGHTNESS, 123)
      );
      expect((await lighting.getValue(QMK_BACKLIGHT_EFFECT)).slice(0, 3)).toEqual(
        Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_BACKLIGHT_EFFECT, 1)
      );
      expect(await lighting.supportedVialRgbEffects()).toEqual([1, 2]);
      expect(await lighting.getVialRgbMode()).toEqual({ mode: 2, speed: 99, hsv: [33, 44, 55] });
    });
  });

  it("polls matrix state and drives the unlock display path through the fake device", async () => {
    const keyboard = new VirtualKeyboard({ rows: 2, cols: 9 });
    keyboard.unlockStatus = 1;
    keyboard.unlockKeys = [
      [0, 0],
      [1, 8]
    ];

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const matrix = driver.createMatrixTester();

      expect(await matrix.unlockStatus()).toEqual({
        unlocked: true,
        inProgress: false,
        keys: [
          { row: 0, col: 0 },
          { row: 1, col: 8 }
        ]
      });

      await matrix.startUnlock();
      expect((await matrix.unlockStatus()).inProgress).toBe(true);
      expect(await matrix.pollUnlock()).toEqual({ unlocked: true, inProgress: false });

      matrix.setMatrixState(Uint8Array.of(0b00000001, 0b00000001, 0b00000010, 0b00000000));
      expect(await matrix.pollRows()).toEqual([
        [true, false, false, false, false, false, false, false, true],
        [false, true, false, false, false, false, false, false, false]
      ]);

      await matrix.lock();
      expect(await matrix.unlockStatus()).toMatchObject({ unlocked: false, inProgress: false });
    });
  });
});
