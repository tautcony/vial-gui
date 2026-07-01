import { describe, expect, it } from "vitest";

import {
  BUFFER_FETCH_CHUNK,
  CMD_VIA_KEYMAP_GET_BUFFER,
  CMD_VIA_SET_KEYBOARD_VALUE,
  CMD_VIA_SET_KEYCODE,
  CMD_VIA_VIAL_PREFIX,
  CMD_VIAL_SET_ENCODER,
  VIA_LAYOUT_OPTIONS
} from "../../src/core/protocol/constants";
import {
  buildGetDefinitionBlockCommand,
  buildKeymapBufferReadCommand,
  buildQmkSettingsQueryCommand,
  buildSetEncoderCommand,
  buildSetKeycodeCommand,
  buildSetLayoutOptionsCommand
} from "../../src/core/protocol/keyboard";

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex").toUpperCase();
}

describe("protocol keyboard command packing", () => {
  it("ports representative protocol constants", () => {
    expect(CMD_VIA_SET_KEYCODE).toBe(0x05);
    expect(CMD_VIA_KEYMAP_GET_BUFFER).toBe(0x12);
    expect(CMD_VIA_VIAL_PREFIX).toBe(0xfe);
    expect(CMD_VIAL_SET_ENCODER).toBe(0x04);
    expect(BUFFER_FETCH_CHUNK).toBe(28);
  });

  it("packs set key commands using Python's >BBBBH layout", () => {
    expect(hex(buildSetKeycodeCommand(1, 1, 0, 9))).toBe("050101000009");
    expect(hex(buildSetKeycodeCommand(1, 1, 0, 10))).toBe("05010100000A");
  });

  it("packs set encoder commands using Python's >BBBBBH layout", () => {
    expect(hex(buildSetEncoderCommand(1, 0, 1, 0x20))).toBe("FE040100010020");
  });

  it("packs keymap buffer reads using Python's >BHB layout", () => {
    expect(hex(buildKeymapBufferReadCommand(0, 8))).toBe("12000008");
    expect(hex(buildKeymapBufferReadCommand(28, 4))).toBe("12001C04");
  });

  it("packs layout option writes using Python's >BBI layout", () => {
    expect(hex(buildSetLayoutOptionsCommand(0x01020304))).toBe("030201020304");
    expect(buildSetLayoutOptionsCommand(0)[0]).toBe(CMD_VIA_SET_KEYBOARD_VALUE);
    expect(buildSetLayoutOptionsCommand(0)[1]).toBe(VIA_LAYOUT_OPTIONS);
  });

  it("packs little-endian Vial and QMK helper commands where Python uses < formats", () => {
    expect(hex(buildGetDefinitionBlockCommand(0x01020304))).toBe("FE0204030201");
    expect(hex(buildQmkSettingsQueryCommand(0x1234))).toBe("FE093412");
  });
});
