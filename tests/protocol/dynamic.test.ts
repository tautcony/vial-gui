import { describe, expect, it } from "vitest";

import {
  DYNAMIC_VIAL_ALT_REPEAT_KEY_GET,
  DYNAMIC_VIAL_ALT_REPEAT_KEY_SET,
  DYNAMIC_VIAL_COMBO_GET,
  DYNAMIC_VIAL_COMBO_SET,
  DYNAMIC_VIAL_KEY_OVERRIDE_GET,
  DYNAMIC_VIAL_KEY_OVERRIDE_SET,
  DYNAMIC_VIAL_TAP_DANCE_GET,
  DYNAMIC_VIAL_TAP_DANCE_SET
} from "../../src/core/protocol/constants";
import {
  buildDynamicEntryCountQueryCommand,
  buildDynamicEntryGetCommand,
  buildDynamicEntrySetCommand,
  parseDynamicEntryCounts
} from "../../src/core/protocol/dynamic";
import {
  parseAltRepeatKeyEntry,
  parseComboEntry,
  parseKeyOverrideEntry,
  parseTapDanceEntry,
  serializeAltRepeatKeyEntry,
  serializeComboEntry,
  serializeKeyOverrideEntry,
  serializeTapDanceEntry
} from "../../src/core/protocol/dynamicEntries";

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex").toUpperCase();
}

describe("protocol dynamic command packing", () => {
  it("packs dynamic entry count queries", () => {
    expect(hex(buildDynamicEntryCountQueryCommand())).toBe("FE0D00");
  });

  it("parses dynamic entry counts and supported feature bits", () => {
    expect(parseDynamicEntryCounts(Uint8Array.of(4, 5, 6, 7, 0b11), 5)).toEqual({
      tapDanceCount: 4,
      comboCount: 5,
      keyOverrideCount: 6,
      altRepeatKeyCount: 7,
      supportedFeatures: ["caps_word", "layer_lock", "persistent_default_layer", "repeat_key"]
    });
  });

  it("packs dynamic get commands as FE 0D op idx", () => {
    expect(hex(buildDynamicEntryGetCommand(DYNAMIC_VIAL_TAP_DANCE_GET, 2))).toBe("FE0D0102");
    expect(hex(buildDynamicEntryGetCommand(DYNAMIC_VIAL_COMBO_GET, 3))).toBe("FE0D0303");
    expect(hex(buildDynamicEntryGetCommand(DYNAMIC_VIAL_KEY_OVERRIDE_GET, 4))).toBe("FE0D0504");
    expect(hex(buildDynamicEntryGetCommand(DYNAMIC_VIAL_ALT_REPEAT_KEY_GET, 5))).toBe("FE0D0705");
  });

  it("serializes combo and tap dance entries as five little-endian uint16 values", () => {
    const combo = serializeComboEntry([1, 0x0203, 0x0405, 0x0607, 0x0809]);
    expect(hex(combo)).toBe("01000302050407060908");
    expect(parseComboEntry(combo)).toEqual([1, 0x0203, 0x0405, 0x0607, 0x0809]);

    const tapDance = serializeTapDanceEntry([0x1111, 0x2222, 0x3333, 0x4444, 1000]);
    expect(hex(tapDance)).toBe("1111222233334444E803");
    expect(parseTapDanceEntry(tapDance)).toEqual([0x1111, 0x2222, 0x3333, 0x4444, 1000]);
  });

  it("packs dynamic set commands with serialized combo and tap dance payloads", () => {
    expect(hex(buildDynamicEntrySetCommand(DYNAMIC_VIAL_COMBO_SET, 1, serializeComboEntry([1, 2, 3, 4, 5])))).toBe(
      "FE0D040101000200030004000500"
    );
    expect(
      hex(buildDynamicEntrySetCommand(DYNAMIC_VIAL_TAP_DANCE_SET, 2, serializeTapDanceEntry([6, 7, 8, 9, 10])))
    ).toBe("FE0D020206000700080009000A00");
  });

  it("serializes key override entries as Python's <HHHBBBB format", () => {
    const payload = serializeKeyOverrideEntry({
      trigger: 0x0102,
      replacement: 0x0304,
      layers: 0x0506,
      triggerMods: 0x07,
      negativeModMask: 0x08,
      suppressedMods: 0x09,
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

    expect(hex(payload)).toBe("02010403060507080995");
    expect(hex(buildDynamicEntrySetCommand(DYNAMIC_VIAL_KEY_OVERRIDE_SET, 6, payload))).toBe(
      "FE0D060602010403060507080995"
    );
    expect(parseKeyOverrideEntry(payload)).toEqual({
      trigger: 0x0102,
      replacement: 0x0304,
      layers: 0x0506,
      triggerMods: 0x07,
      negativeModMask: 0x08,
      suppressedMods: 0x09,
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
  });

  it("serializes alt repeat key entries as Python's <HHBB format", () => {
    const payload = serializeAltRepeatKeyEntry({
      keycode: 0x1112,
      altKeycode: 0x1314,
      allowedMods: 0x15,
      options: {
        defaultToThisAltKey: true,
        bidirectional: false,
        ignoreModHandedness: true,
        enabled: true
      }
    });

    expect(hex(payload)).toBe("12111413150D");
    expect(hex(buildDynamicEntrySetCommand(DYNAMIC_VIAL_ALT_REPEAT_KEY_SET, 7, payload))).toBe("FE0D080712111413150D");
    expect(parseAltRepeatKeyEntry(payload)).toEqual({
      keycode: 0x1112,
      altKeycode: 0x1314,
      allowedMods: 0x15,
      options: {
        defaultToThisAltKey: true,
        bidirectional: false,
        ignoreModHandedness: true,
        enabled: true
      }
    });
  });
});
