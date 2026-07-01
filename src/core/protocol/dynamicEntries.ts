export type FiveKeycodeEntry = readonly [number, number, number, number, number];

export interface KeyOverrideOptions {
  activationTriggerDown: boolean;
  activationRequiredModDown: boolean;
  activationNegativeModUp: boolean;
  oneMod: boolean;
  noReregisterTrigger: boolean;
  noUnregisterOnOtherKeyDown: boolean;
  enabled: boolean;
}

export interface KeyOverrideEntry {
  trigger: number;
  replacement: number;
  layers: number;
  triggerMods: number;
  negativeModMask: number;
  suppressedMods: number;
  options: KeyOverrideOptions | number;
}

export interface AltRepeatKeyOptions {
  defaultToThisAltKey: boolean;
  bidirectional: boolean;
  ignoreModHandedness: boolean;
  enabled: boolean;
}

export interface AltRepeatKeyEntry {
  keycode: number;
  altKeycode: number;
  allowedMods: number;
  options: AltRepeatKeyOptions | number;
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

export function serializeFiveKeycodeEntry(entry: FiveKeycodeEntry): Uint8Array {
  const [bytes, view] = packet(10);
  entry.forEach((keycode, index) => {
    assertUint(`entry[${index}]`, keycode, 0xffff);
    view.setUint16(index * 2, keycode, true);
  });
  return bytes;
}

export function parseFiveKeycodeEntry(payload: Uint8Array): FiveKeycodeEntry {
  if (payload.length < 10) {
    throw new RangeError("five-keycode dynamic entry payload must contain at least ten bytes");
  }
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  return [
    view.getUint16(0, true),
    view.getUint16(2, true),
    view.getUint16(4, true),
    view.getUint16(6, true),
    view.getUint16(8, true)
  ];
}

export const serializeComboEntry = serializeFiveKeycodeEntry;
export const parseComboEntry = parseFiveKeycodeEntry;
export const serializeTapDanceEntry = serializeFiveKeycodeEntry;
export const parseTapDanceEntry = parseFiveKeycodeEntry;

export function packKeyOverrideOptions(options: KeyOverrideOptions): number {
  return (
    (Number(options.activationTriggerDown) << 0) |
    (Number(options.activationRequiredModDown) << 1) |
    (Number(options.activationNegativeModUp) << 2) |
    (Number(options.oneMod) << 3) |
    (Number(options.noReregisterTrigger) << 4) |
    (Number(options.noUnregisterOnOtherKeyDown) << 5) |
    (Number(options.enabled) << 7)
  );
}

export function unpackKeyOverrideOptions(value: number): KeyOverrideOptions {
  assertUint("options", value, 0xff);
  return {
    activationTriggerDown: (value & (1 << 0)) !== 0,
    activationRequiredModDown: (value & (1 << 1)) !== 0,
    activationNegativeModUp: (value & (1 << 2)) !== 0,
    oneMod: (value & (1 << 3)) !== 0,
    noReregisterTrigger: (value & (1 << 4)) !== 0,
    noUnregisterOnOtherKeyDown: (value & (1 << 5)) !== 0,
    enabled: (value & (1 << 7)) !== 0
  };
}

export function serializeKeyOverrideEntry(entry: KeyOverrideEntry): Uint8Array {
  assertUint("trigger", entry.trigger, 0xffff);
  assertUint("replacement", entry.replacement, 0xffff);
  assertUint("layers", entry.layers, 0xffff);
  assertUint("triggerMods", entry.triggerMods, 0xff);
  assertUint("negativeModMask", entry.negativeModMask, 0xff);
  assertUint("suppressedMods", entry.suppressedMods, 0xff);
  const options = typeof entry.options === "number" ? entry.options : packKeyOverrideOptions(entry.options);
  assertUint("options", options, 0xff);

  const [bytes, view] = packet(10);
  view.setUint16(0, entry.trigger, true);
  view.setUint16(2, entry.replacement, true);
  view.setUint16(4, entry.layers, true);
  view.setUint8(6, entry.triggerMods);
  view.setUint8(7, entry.negativeModMask);
  view.setUint8(8, entry.suppressedMods);
  view.setUint8(9, options);
  return bytes;
}

export function parseKeyOverrideEntry(payload: Uint8Array): KeyOverrideEntry {
  if (payload.length < 10) {
    throw new RangeError("key override payload must contain at least ten bytes");
  }
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  return {
    trigger: view.getUint16(0, true),
    replacement: view.getUint16(2, true),
    layers: view.getUint16(4, true),
    triggerMods: view.getUint8(6),
    negativeModMask: view.getUint8(7),
    suppressedMods: view.getUint8(8),
    options: unpackKeyOverrideOptions(view.getUint8(9))
  };
}

export function packAltRepeatKeyOptions(options: AltRepeatKeyOptions): number {
  return (
    (Number(options.defaultToThisAltKey) << 0) |
    (Number(options.bidirectional) << 1) |
    (Number(options.ignoreModHandedness) << 2) |
    (Number(options.enabled) << 3)
  );
}

export function unpackAltRepeatKeyOptions(value: number): AltRepeatKeyOptions {
  assertUint("options", value, 0xff);
  return {
    defaultToThisAltKey: (value & (1 << 0)) !== 0,
    bidirectional: (value & (1 << 1)) !== 0,
    ignoreModHandedness: (value & (1 << 2)) !== 0,
    enabled: (value & (1 << 3)) !== 0
  };
}

export function serializeAltRepeatKeyEntry(entry: AltRepeatKeyEntry): Uint8Array {
  assertUint("keycode", entry.keycode, 0xffff);
  assertUint("altKeycode", entry.altKeycode, 0xffff);
  assertUint("allowedMods", entry.allowedMods, 0xff);
  const options = typeof entry.options === "number" ? entry.options : packAltRepeatKeyOptions(entry.options);
  assertUint("options", options, 0xff);

  const [bytes, view] = packet(6);
  view.setUint16(0, entry.keycode, true);
  view.setUint16(2, entry.altKeycode, true);
  view.setUint8(4, entry.allowedMods);
  view.setUint8(5, options);
  return bytes;
}

export function parseAltRepeatKeyEntry(payload: Uint8Array): AltRepeatKeyEntry {
  if (payload.length < 6) {
    throw new RangeError("alt repeat key payload must contain at least six bytes");
  }
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  return {
    keycode: view.getUint16(0, true),
    altKeycode: view.getUint16(2, true),
    allowedMods: view.getUint8(4),
    options: unpackAltRepeatKeyOptions(view.getUint8(5))
  };
}
