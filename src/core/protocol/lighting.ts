import {
  CMD_VIA_LIGHTING_GET_VALUE,
  CMD_VIA_LIGHTING_SAVE,
  CMD_VIA_LIGHTING_SET_VALUE,
  VIALRGB_GET_INFO,
  VIALRGB_GET_MODE,
  VIALRGB_GET_SUPPORTED,
  VIALRGB_SET_MODE
} from "./constants";

export type Hsv = readonly [number, number, number];

export interface VialRgbInfo {
  readonly protocolVersion: number;
  readonly maximumBrightness: number;
}

export interface VialRgbMode {
  readonly mode: number;
  readonly speed: number;
  readonly hsv: Hsv;
}

function assertUint(name: string, value: number, max: number): void {
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new RangeError(`${name} must be an integer from 0 to ${max}`);
  }
}

function packet(length: number): [Uint8Array, DataView] {
  const bytes = new Uint8Array(length);
  return [bytes, new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)];
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

export function buildLightingGetValueCommand(valueId: number): Uint8Array {
  assertUint("valueId", valueId, 0xff);
  return Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, valueId);
}

export function buildLightingSetValueCommand(valueId: number, first: number, second?: number): Uint8Array {
  assertUint("valueId", valueId, 0xff);
  assertUint("first", first, 0xff);
  if (second === undefined) {
    return Uint8Array.of(CMD_VIA_LIGHTING_SET_VALUE, valueId, first);
  }
  assertUint("second", second, 0xff);
  return Uint8Array.of(CMD_VIA_LIGHTING_SET_VALUE, valueId, first, second);
}

export function buildVialRgbInfoCommand(): Uint8Array {
  return buildLightingGetValueCommand(VIALRGB_GET_INFO);
}

export function buildVialRgbModeCommand(): Uint8Array {
  return buildLightingGetValueCommand(VIALRGB_GET_MODE);
}

export function buildVialRgbSupportedCommand(start: number): Uint8Array {
  assertUint("start", start, 0xffff);
  const [bytes, view] = packet(4);
  view.setUint8(0, CMD_VIA_LIGHTING_GET_VALUE);
  view.setUint8(1, VIALRGB_GET_SUPPORTED);
  view.setUint16(2, start, true);
  return bytes;
}

export function buildVialRgbSetModeCommand(mode: number, speed: number, hsv: Hsv): Uint8Array {
  assertUint("mode", mode, 0xffff);
  assertUint("speed", speed, 0xff);
  assertUint("hue", hsv[0], 0xff);
  assertUint("saturation", hsv[1], 0xff);
  assertUint("value", hsv[2], 0xff);
  const [bytes, view] = packet(8);
  view.setUint8(0, CMD_VIA_LIGHTING_SET_VALUE);
  view.setUint8(1, VIALRGB_SET_MODE);
  view.setUint16(2, mode, true);
  bytes[4] = speed;
  bytes[5] = hsv[0];
  bytes[6] = hsv[1];
  bytes[7] = hsv[2];
  return bytes;
}

export function buildLightingSaveCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_LIGHTING_SAVE);
}

export function parseLightingValue(response: Uint8Array): number {
  return response[2] ?? 0;
}

export function parseLightingColor(response: Uint8Array): [number, number] {
  return [response[2] ?? 0, response[3] ?? 0];
}

export function parseVialRgbInfo(response: Uint8Array): VialRgbInfo {
  const view = viewOf(response);
  return {
    protocolVersion: view.getUint16(2, true),
    maximumBrightness: response[4] ?? 0
  };
}

export function parseVialRgbSupportedEffects(response: Uint8Array): number[] {
  const view = viewOf(response);
  const effects: number[] = [];
  for (let offset = 2; offset + 1 < response.length; offset += 2) {
    const effect = view.getUint16(offset, true);
    if (effect === 0xffff) {
      break;
    }
    effects.push(effect);
  }
  return effects;
}

export function parseVialRgbMode(response: Uint8Array): VialRgbMode {
  const view = viewOf(response);
  return {
    mode: view.getUint16(2, true),
    speed: response[4] ?? 0,
    hsv: [response[5] ?? 0, response[6] ?? 0, response[7] ?? 0]
  };
}
