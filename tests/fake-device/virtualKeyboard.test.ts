import { describe, expect, it } from "vitest";

import {
  CMD_VIA_GET_KEYBOARD_VALUE,
  CMD_VIA_LIGHTING_GET_VALUE,
  CMD_VIA_LIGHTING_SET_VALUE,
  CMD_VIA_MACRO_GET_BUFFER,
  CMD_VIA_MACRO_GET_BUFFER_SIZE,
  CMD_VIA_MACRO_GET_COUNT,
  CMD_VIA_MACRO_SET_BUFFER,
  CMD_VIAL_QMK_SETTINGS_GET,
  DYNAMIC_VIAL_ALT_REPEAT_KEY_GET,
  DYNAMIC_VIAL_ALT_REPEAT_KEY_SET,
  DYNAMIC_VIAL_COMBO_GET,
  DYNAMIC_VIAL_COMBO_SET,
  DYNAMIC_VIAL_KEY_OVERRIDE_GET,
  DYNAMIC_VIAL_KEY_OVERRIDE_SET,
  DYNAMIC_VIAL_TAP_DANCE_GET,
  DYNAMIC_VIAL_TAP_DANCE_SET,
  QMK_RGBLIGHT_BRIGHTNESS,
  VIA_LAYOUT_OPTIONS,
  VIALRGB_GET_INFO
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
import {
  buildGetDefinitionBlockCommand,
  buildGetDefinitionSizeCommand,
  buildGetEncoderCommand,
  buildGetKeyboardIdCommand,
  buildGetLayerCountCommand,
  buildGetProtocolVersionCommand,
  buildGetUnlockStatusCommand,
  buildKeymapBufferReadCommand,
  buildLockCommand,
  buildMatrixPollCommand,
  buildQmkSettingsQueryCommand,
  buildQmkSettingsResetCommand,
  buildQmkSettingsSetCommand,
  buildSetEncoderCommand,
  buildSetKeycodeCommand,
  buildSetLayoutOptionsCommand,
  buildUnlockPollCommand,
  buildUnlockStartCommand
} from "../../src/core/protocol/keyboard";
import {
  createFakeHidRawTransport,
  createFakeHidService,
  FAKE_HID_METADATA,
  FAKE_HIDRAW_DEVICE_INFO,
  HID_REPORT_LENGTH,
  HID_WRITE_LENGTH,
  VirtualKeyboard
} from "../../src/test/fakes";

function hidSend(
  device: { write(data: Uint8Array): number; read(size: number, timeoutMs?: number): Uint8Array },
  command: Uint8Array
): Uint8Array {
  const report = new Uint8Array(HID_WRITE_LENGTH);
  report.set(command, 1);
  expect(device.write(report)).toBe(HID_WRITE_LENGTH);
  return device.read(HID_REPORT_LENGTH, 500);
}

async function serviceSend(
  connection: { send(report: Uint8Array): Promise<void>; receive(): Promise<Uint8Array> },
  command: Uint8Array
): Promise<Uint8Array> {
  await connection.send(command);
  return connection.receive();
}

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function bufferCommand(command: number, offset: number, size: number, payload?: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(4 + (payload?.length ?? 0));
  const data = view(bytes);
  data.setUint8(0, command);
  data.setUint16(1, offset, false);
  data.setUint8(3, size);
  if (payload) {
    bytes.set(payload, 4);
  }
  return bytes;
}

describe("fake HID virtual Vial keyboard", () => {
  it("enumerates one keyboard through service and hidraw-compatible facades", async () => {
    const keyboard = new VirtualKeyboard();
    const service = createFakeHidService(keyboard);
    await expect(service.enumerate()).resolves.toEqual([FAKE_HID_METADATA]);

    const connection = await service.open("/magic/path/for/tests");
    const response = await serviceSend(connection, buildGetProtocolVersionCommand());
    expect(response.slice(0, 3)).toEqual(Uint8Array.of(0x01, 0x00, 0x09));
    expect(connection.isOpen).toBe(true);
    await connection.close();
    expect(connection.isOpen).toBe(false);

    const raw = createFakeHidRawTransport(keyboard);
    expect(raw.enumerate()).toEqual([FAKE_HIDRAW_DEVICE_INFO]);
    const device = raw.device();
    device.open_path("/magic/path/for/tests");
    expect(hidSend(device, buildGetProtocolVersionCommand()).slice(0, 3)).toEqual(Uint8Array.of(0x01, 0x00, 0x09));
    expect(device.writes[0]).toHaveLength(33);
    expect(device.writes[0]?.[0]).toBe(0);
  });

  it("returns Vial identity, layer count, and deterministic definition chunks", () => {
    const compressedDefinition = Uint8Array.from({ length: 70 }, (_, index) => index + 1);
    const keyboard = new VirtualKeyboard({ compressedDefinition });
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    const id = hidSend(device, buildGetKeyboardIdCommand());
    expect(view(id).getUint32(0, true)).toBe(6);
    expect(view(id).getBigUint64(4, true)).toBe(0xf00dfacedeadbeefn);

    expect(view(hidSend(device, buildGetDefinitionSizeCommand())).getUint32(0, true)).toBe(70);
    expect(hidSend(device, buildGetDefinitionBlockCommand(0))).toEqual(compressedDefinition.slice(0, 32));
    expect(hidSend(device, buildGetDefinitionBlockCommand(1))).toEqual(compressedDefinition.slice(32, 64));

    const finalBlock = hidSend(device, buildGetDefinitionBlockCommand(2));
    expect(finalBlock.slice(0, 6)).toEqual(compressedDefinition.slice(64, 70));
    expect(finalBlock.slice(6)).toEqual(new Uint8Array(26));
    expect(hidSend(device, buildGetLayerCountCommand()).slice(0, 2)).toEqual(Uint8Array.of(0x11, 4));
  });

  it("supports 4-layer 2x2 keymap writes and big-endian keymap buffer reads", () => {
    const keyboard = new VirtualKeyboard();
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    hidSend(device, buildSetKeycodeCommand(0, 0, 0, 0x0005));
    hidSend(device, buildSetKeycodeCommand(1, 1, 1, 0x1234));
    expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x0005);
    expect(keyboard.keymap[1]?.[1]?.[1]).toBe(0x1234);

    const buffer = hidSend(device, buildKeymapBufferReadCommand(0, 16));
    expect(buffer.slice(0, 4)).toEqual(Uint8Array.of(0x12, 0x00, 0x00, 0x10));
    expect(buffer.slice(4, 12)).toEqual(Uint8Array.of(0x00, 0x05, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00));
    expect(buffer.slice(12, 20)).toEqual(Uint8Array.of(0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x12, 0x34));
  });

  it("supports macro count, 512-byte macro buffer get/set, and 32-byte response padding", () => {
    const keyboard = new VirtualKeyboard();
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    expect(hidSend(device, Uint8Array.of(CMD_VIA_MACRO_GET_COUNT)).slice(0, 2)).toEqual(Uint8Array.of(0x0c, 8));
    expect(hidSend(device, Uint8Array.of(CMD_VIA_MACRO_GET_BUFFER_SIZE)).slice(0, 3)).toEqual(
      Uint8Array.of(0x0d, 0x02, 0x00)
    );

    const chunk = Uint8Array.of(1, 2, 3, 4, 5);
    hidSend(device, bufferCommand(CMD_VIA_MACRO_SET_BUFFER, 10, chunk.length, chunk));
    expect(keyboard.macroBuffer.slice(10, 15)).toEqual(chunk);

    const response = hidSend(device, bufferCommand(CMD_VIA_MACRO_GET_BUFFER, 8, 8));
    expect(response).toHaveLength(32);
    expect(response.slice(0, 4)).toEqual(Uint8Array.of(0x0e, 0x00, 0x08, 0x08));
    expect(response.slice(4, 12)).toEqual(Uint8Array.of(0, 0, 1, 2, 3, 4, 5, 0));
    expect(response.slice(12)).toEqual(new Uint8Array(20));
  });

  it("supports dynamic counts/features plus combo and tap dance get/set", () => {
    const keyboard = new VirtualKeyboard({
      combos: [[0, 0x0106, 0, 0, 0]],
      tapDance: [[4, 5, 6, 7, 200]]
    });
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    expect(parseDynamicEntryCounts(hidSend(device, buildDynamicEntryCountQueryCommand()), 6)).toEqual({
      tapDanceCount: 1,
      comboCount: 1,
      keyOverrideCount: 0,
      altRepeatKeyCount: 0,
      supportedFeatures: ["caps_word", "layer_lock", "persistent_default_layer"]
    });

    expect(parseComboEntry(hidSend(device, buildDynamicEntryGetCommand(DYNAMIC_VIAL_COMBO_GET, 0)).slice(1))).toEqual([
      0,
      0x0106,
      0,
      0,
      0
    ]);
    hidSend(device, buildDynamicEntrySetCommand(DYNAMIC_VIAL_COMBO_SET, 0, serializeComboEntry([4, 8, 0, 0x0207, 5])));
    expect(keyboard.combos[0]).toEqual([4, 8, 0, 0x0207, 5]);

    expect(parseTapDanceEntry(hidSend(device, buildDynamicEntryGetCommand(DYNAMIC_VIAL_TAP_DANCE_GET, 0)).slice(1))).toEqual([
      4,
      5,
      6,
      7,
      200
    ]);
    hidSend(device, buildDynamicEntrySetCommand(DYNAMIC_VIAL_TAP_DANCE_SET, 0, serializeTapDanceEntry([4, 5, 6, 7, 123])));
    expect(keyboard.tapDance[0]).toEqual([4, 5, 6, 7, 123]);
  });

  it("supports key override and alt repeat dynamic entries", () => {
    const keyboard = new VirtualKeyboard({
      keyOverrides: [
        {
          trigger: 1,
          replacement: 2,
          layers: 3,
          triggerMods: 4,
          negativeModMask: 5,
          suppressedMods: 6,
          options: 0x80
        }
      ],
      altRepeatKeys: [{ keycode: 7, altKeycode: 8, allowedMods: 9, options: 0x0f }]
    });
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    expect(parseKeyOverrideEntry(hidSend(device, buildDynamicEntryGetCommand(DYNAMIC_VIAL_KEY_OVERRIDE_GET, 0)).slice(1))).toMatchObject({
      trigger: 1,
      replacement: 2,
      layers: 3,
      triggerMods: 4,
      negativeModMask: 5,
      suppressedMods: 6
    });
    hidSend(
      device,
      buildDynamicEntrySetCommand(
        DYNAMIC_VIAL_KEY_OVERRIDE_SET,
        0,
        serializeKeyOverrideEntry({
          trigger: 10,
          replacement: 11,
          layers: 12,
          triggerMods: 13,
          negativeModMask: 14,
          suppressedMods: 15,
          options: 0x95
        })
      )
    );
    expect(keyboard.keyOverrides[0]?.trigger).toBe(10);

    expect(parseAltRepeatKeyEntry(hidSend(device, buildDynamicEntryGetCommand(DYNAMIC_VIAL_ALT_REPEAT_KEY_GET, 0)).slice(1))).toMatchObject({
      keycode: 7,
      altKeycode: 8,
      allowedMods: 9
    });
    hidSend(
      device,
      buildDynamicEntrySetCommand(
        DYNAMIC_VIAL_ALT_REPEAT_KEY_SET,
        0,
        serializeAltRepeatKeyEntry({ keycode: 20, altKeycode: 21, allowedMods: 22, options: 0x0d })
      )
    );
    expect(keyboard.altRepeatKeys[0]?.keycode).toBe(20);
  });

  it("supports unlock, matrix, layout options, and QMK settings stubs", () => {
    const keyboard = new VirtualKeyboard();
    keyboard.unlockKeys = [
      [0, 0],
      [1, 1]
    ];
    keyboard.setMatrixState(Uint8Array.of(0xaa, 0xbb, 0xcc));
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    let unlock = hidSend(device, buildGetUnlockStatusCommand());
    expect(unlock.slice(0, 6)).toEqual(Uint8Array.of(0, 0, 0, 0, 1, 1));
    hidSend(device, buildUnlockStartCommand());
    unlock = hidSend(device, buildGetUnlockStatusCommand());
    expect(unlock[1]).toBe(1);
    expect(hidSend(device, buildUnlockPollCommand()).slice(0, 2)).toEqual(Uint8Array.of(0, 0));
    hidSend(device, buildLockCommand());

    expect(hidSend(device, buildMatrixPollCommand()).slice(0, 3)).toEqual(Uint8Array.of(0xaa, 0xbb, 0xcc));
    hidSend(device, buildSetLayoutOptionsCommand(0x01020304));
    expect(hidSend(device, Uint8Array.of(CMD_VIA_GET_KEYBOARD_VALUE, VIA_LAYOUT_OPTIONS)).slice(0, 6)).toEqual(
      Uint8Array.of(0x02, 0x02, 0x01, 0x02, 0x03, 0x04)
    );

    expect(hidSend(device, buildQmkSettingsQueryCommand(0xffff))).toEqual(new Uint8Array(32).fill(0xff));
    hidSend(device, buildQmkSettingsSetCommand(0x1234, Uint8Array.of(0xab, 0xcd)));
    expect(hidSend(device, buildQmkSettingsQueryCommand(0)).slice(0, 4)).toEqual(Uint8Array.of(0x34, 0x12, 0xff, 0xff));
    expect(hidSend(device, Uint8Array.of(0xfe, CMD_VIAL_QMK_SETTINGS_GET, 0x34, 0x12)).slice(0, 3)).toEqual(
      Uint8Array.of(0, 0xab, 0xcd)
    );
    hidSend(device, buildQmkSettingsResetCommand());
    expect(hidSend(device, buildQmkSettingsQueryCommand(0))).toEqual(new Uint8Array(32).fill(0xff));
  });

  it("supports encoder get/set and RGB/light stubs", () => {
    const keyboard = new VirtualKeyboard({ encoderCount: 1 });
    const device = createFakeHidRawTransport(keyboard).device();
    device.openPath("/magic/path/for/tests");

    expect(hidSend(device, buildGetEncoderCommand(0, 0)).slice(0, 4)).toEqual(Uint8Array.of(0, 0, 0, 0));
    hidSend(device, buildSetEncoderCommand(0, 0, 1, 0x0020));
    expect(hidSend(device, buildGetEncoderCommand(0, 0)).slice(0, 4)).toEqual(Uint8Array.of(0, 0, 0, 0x20));

    hidSend(device, Uint8Array.of(CMD_VIA_LIGHTING_SET_VALUE, QMK_RGBLIGHT_BRIGHTNESS, 200));
    expect(keyboard.lighting.rgblightBrightness).toBe(200);
    expect(hidSend(device, Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_BRIGHTNESS)).slice(0, 3)).toEqual(
      Uint8Array.of(0x08, QMK_RGBLIGHT_BRIGHTNESS, 200)
    );

    expect(hidSend(device, Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_INFO)).slice(0, 5)).toEqual(
      Uint8Array.of(0x08, VIALRGB_GET_INFO, 1, 0, 255)
    );
  });
});

