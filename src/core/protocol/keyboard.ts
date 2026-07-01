import {
  CMD_VIA_GET_KEYBOARD_VALUE,
  CMD_VIA_GET_LAYER_COUNT,
  CMD_VIA_GET_PROTOCOL_VERSION,
  CMD_VIA_KEYMAP_GET_BUFFER,
  CMD_VIA_SET_KEYBOARD_VALUE,
  CMD_VIA_SET_KEYCODE,
  CMD_VIA_VIAL_PREFIX,
  CMD_VIAL_GET_DEFINITION,
  CMD_VIAL_GET_ENCODER,
  CMD_VIAL_GET_KEYBOARD_ID,
  CMD_VIAL_GET_SIZE,
  CMD_VIAL_GET_UNLOCK_STATUS,
  CMD_VIAL_LOCK,
  CMD_VIAL_QMK_SETTINGS_GET,
  CMD_VIAL_QMK_SETTINGS_QUERY,
  CMD_VIAL_QMK_SETTINGS_RESET,
  CMD_VIAL_QMK_SETTINGS_SET,
  CMD_VIAL_SET_ENCODER,
  CMD_VIAL_UNLOCK_POLL,
  CMD_VIAL_UNLOCK_START,
  VIA_LAYOUT_OPTIONS,
  VIA_SWITCH_MATRIX_STATE
} from "./constants";

function assertUint(name: string, value: number, max: number): void {
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new RangeError(`${name} must be an integer from 0 to ${max}`);
  }
}

function packet(length: number): [Uint8Array, DataView] {
  const bytes = new Uint8Array(length);
  return [bytes, new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)];
}

export function buildGetProtocolVersionCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_GET_PROTOCOL_VERSION);
}

export function buildGetLayerCountCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_GET_LAYER_COUNT);
}

export function buildGetKeyboardIdCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_GET_KEYBOARD_ID);
}

export function buildGetDefinitionSizeCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_GET_SIZE);
}

export function buildGetDefinitionBlockCommand(block: number): Uint8Array {
  assertUint("block", block, 0xffffffff);
  const [bytes, view] = packet(6);
  view.setUint8(0, CMD_VIA_VIAL_PREFIX);
  view.setUint8(1, CMD_VIAL_GET_DEFINITION);
  view.setUint32(2, block, true);
  return bytes;
}

export function buildKeymapBufferReadCommand(offset: number, size: number): Uint8Array {
  assertUint("offset", offset, 0xffff);
  assertUint("size", size, 0xff);
  const [bytes, view] = packet(4);
  view.setUint8(0, CMD_VIA_KEYMAP_GET_BUFFER);
  view.setUint16(1, offset, false);
  view.setUint8(3, size);
  return bytes;
}

export function buildGetEncoderCommand(layer: number, index: number): Uint8Array {
  assertUint("layer", layer, 0xff);
  assertUint("index", index, 0xff);
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_GET_ENCODER, layer, index);
}

export function buildSetKeycodeCommand(layer: number, row: number, col: number, keycode: number): Uint8Array {
  assertUint("layer", layer, 0xff);
  assertUint("row", row, 0xff);
  assertUint("col", col, 0xff);
  assertUint("keycode", keycode, 0xffff);
  const [bytes, view] = packet(6);
  view.setUint8(0, CMD_VIA_SET_KEYCODE);
  view.setUint8(1, layer);
  view.setUint8(2, row);
  view.setUint8(3, col);
  view.setUint16(4, keycode, false);
  return bytes;
}

export function buildSetEncoderCommand(
  layer: number,
  index: number,
  direction: number,
  keycode: number
): Uint8Array {
  assertUint("layer", layer, 0xff);
  assertUint("index", index, 0xff);
  assertUint("direction", direction, 0xff);
  assertUint("keycode", keycode, 0xffff);
  const [bytes, view] = packet(7);
  view.setUint8(0, CMD_VIA_VIAL_PREFIX);
  view.setUint8(1, CMD_VIAL_SET_ENCODER);
  view.setUint8(2, layer);
  view.setUint8(3, index);
  view.setUint8(4, direction);
  view.setUint16(5, keycode, false);
  return bytes;
}

export function buildGetLayoutOptionsCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_GET_KEYBOARD_VALUE, VIA_LAYOUT_OPTIONS);
}

export function buildSetLayoutOptionsCommand(options: number): Uint8Array {
  assertUint("options", options, 0xffffffff);
  const [bytes, view] = packet(6);
  view.setUint8(0, CMD_VIA_SET_KEYBOARD_VALUE);
  view.setUint8(1, VIA_LAYOUT_OPTIONS);
  view.setUint32(2, options, false);
  return bytes;
}

export function buildMatrixPollCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_GET_KEYBOARD_VALUE, VIA_SWITCH_MATRIX_STATE);
}

export function buildGetUnlockStatusCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_GET_UNLOCK_STATUS);
}

export function buildUnlockStartCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_UNLOCK_START);
}

export function buildUnlockPollCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_UNLOCK_POLL);
}

export function buildLockCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_LOCK);
}

export function buildQmkSettingsQueryCommand(qsid: number): Uint8Array {
  assertUint("qsid", qsid, 0xffff);
  const [bytes, view] = packet(4);
  view.setUint8(0, CMD_VIA_VIAL_PREFIX);
  view.setUint8(1, CMD_VIAL_QMK_SETTINGS_QUERY);
  view.setUint16(2, qsid, true);
  return bytes;
}

export function buildQmkSettingsGetCommand(qsid: number): Uint8Array {
  assertUint("qsid", qsid, 0xffff);
  const [bytes, view] = packet(4);
  view.setUint8(0, CMD_VIA_VIAL_PREFIX);
  view.setUint8(1, CMD_VIAL_QMK_SETTINGS_GET);
  view.setUint16(2, qsid, true);
  return bytes;
}

export function buildQmkSettingsSetCommand(qsid: number, payload: Uint8Array): Uint8Array {
  assertUint("qsid", qsid, 0xffff);
  const [bytes, view] = packet(4 + payload.length);
  view.setUint8(0, CMD_VIA_VIAL_PREFIX);
  view.setUint8(1, CMD_VIAL_QMK_SETTINGS_SET);
  view.setUint16(2, qsid, true);
  bytes.set(payload, 4);
  return bytes;
}

export function buildQmkSettingsResetCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_QMK_SETTINGS_RESET);
}
