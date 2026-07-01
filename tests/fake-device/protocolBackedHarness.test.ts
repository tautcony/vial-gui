import { describe, expect, it } from "vitest";

import { createKeycodeRegistry } from "../../src/core/keycodes";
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
import { buildKeycodePickerModel } from "../../src/features/keycodes";
import { resolveKeyboardKeyDisplay } from "../../src/features/keyboard";
import { VirtualKeyboard } from "../../src/test/fakes";
import { withFakeEditorFlowDriver } from "../../src/test/fakeEditorFlows";

describe("protocol-backed editor fake-device harness readiness", () => {
  it("provides renderer and picker primitives for key slots", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 8, tapDanceCount: 2 });

    expect(resolveKeyboardKeyDisplay({ qmkId: "LSFT(KC_A)", registry })).toMatchObject({ innerLabel: "A" });
    expect(buildKeycodePickerModel({ registry }).flatMap((group) => group.items.map((item) => item.qmkId))).toContain(
      "KC_A"
    );
  });

  it("reads and writes macro memory chunks through VirtualKeyboard", async () => {
    const keyboard = new VirtualKeyboard({ macroCount: 3, macroBufferSize: 64 });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const macros = driver.createMacroEditor();

      expect(await macros.count()).toBe(3);
      expect(await macros.bufferSize()).toBe(64);

      const payload = Uint8Array.from({ length: 40 }, (_, index) => index + 1);
      await macros.writeBuffer(8, payload);

      expect(keyboard.macroBuffer.slice(8, 48)).toEqual(payload);
      expect(await macros.readBuffer(4, 12)).toEqual(Uint8Array.of(0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8));
    });
  });

  it("keeps combo and tap dance fake editor flows available", async () => {
    const keyboard = new VirtualKeyboard({
      combos: [[0, 0x0106, 0, 0, 0]],
      tapDance: [[4, 5, 6, 7, 200]]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const combo = driver.createComboEditor(0);
      await combo.selectSlot(3);
      await combo.chooseKey("LSFT(kc)");
      await combo.chooseMaskInner("KC_D");
      expect(keyboard.combos[0]).toEqual([0, 0x0106, 0, 0x0207, 0]);

      const tapDance = driver.createTapDanceEditor(0);
      await tapDance.selectSlot(0);
      await tapDance.chooseKey("KC_Z");
      tapDance.setTimeout(321);
      await tapDance.save();
      expect(keyboard.tapDance[0]).toEqual([0x001d, 5, 6, 7, 321]);
    });
  });

  it("edits key override trigger, replacement, mods, layers, and options with serializer-backed writes", async () => {
    const keyboard = new VirtualKeyboard({
      keyOverrides: [
        {
          trigger: 4,
          replacement: 5,
          layers: 1,
          triggerMods: 0,
          negativeModMask: 0,
          suppressedMods: 0,
          options: 0x80
        }
      ]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const keyOverride = driver.createKeyOverrideEditor(0);

      await keyOverride.chooseTriggerKey("KC_A");
      await keyOverride.chooseReplacementKey("KC_B");
      const next = await keyOverride.update({
        layers: 0b1011,
        triggerMods: 0b0001,
        negativeModMask: 0b0010,
        suppressedMods: 0b0100,
        options: {
          activationTriggerDown: true,
          activationRequiredModDown: false,
          activationNegativeModUp: true,
          oneMod: false,
          noReregisterTrigger: true,
          noUnregisterOnOtherKeyDown: false,
          enabled: true
        }
      });

      expect(next).toMatchObject({ trigger: 4, replacement: 5, layers: 0b1011 });
      expect(keyboard.keyOverrides[0]).toMatchObject({
        trigger: 4,
        replacement: 5,
        layers: 0b1011,
        triggerMods: 0b0001,
        negativeModMask: 0b0010,
        suppressedMods: 0b0100
      });
      expect(keyboard.keyOverrides[0]?.options).toEqual({
        activationTriggerDown: true,
        activationRequiredModDown: false,
        activationNegativeModUp: true,
        oneMod: false,
        noReregisterTrigger: true,
        noUnregisterOnOtherKeyDown: false,
        enabled: true
      });
      expect(packKeyOverrideOptions(keyboard.keyOverrides[0]!.options as KeyOverrideOptions)).toBe(0x95);
    });
  });

  it("edits alt repeat key, alternate key, allowed mods, and options with serializer-backed writes", async () => {
    const keyboard = new VirtualKeyboard({
      altRepeatKeys: [{ keycode: 4, altKeycode: 5, allowedMods: 0, options: 0x08 }]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const altRepeat = driver.createAltRepeatEditor(0);

      await altRepeat.chooseKey("KC_C");
      await altRepeat.chooseAltKey("KC_D");
      await altRepeat.update({
        allowedMods: 0b0011,
        options: {
          defaultToThisAltKey: true,
          bidirectional: false,
          ignoreModHandedness: true,
          enabled: true
        }
      });

      expect(keyboard.altRepeatKeys[0]).toMatchObject({ keycode: 6, altKeycode: 7, allowedMods: 0b0011 });
      expect(packAltRepeatKeyOptions(keyboard.altRepeatKeys[0]!.options as AltRepeatKeyOptions)).toBe(0x0d);
    });
  });

  it("queries, gets, sets, and resets fake QMK settings", async () => {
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

  it("routes QMK rgblight, backlight, VialRGB, and save commands into VirtualKeyboard lighting state", async () => {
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

  it("sets matrix state, polls decoded rows, and tracks locked/unlocked status", async () => {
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
      expect((await matrix.unlockStatus()).unlocked).toBe(false);
    });
  });
});
