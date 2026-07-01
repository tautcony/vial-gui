import {
  CMD_VIA_GET_KEYBOARD_VALUE,
  CMD_VIA_GET_KEYCODE,
  CMD_VIA_GET_LAYER_COUNT,
  CMD_VIA_GET_PROTOCOL_VERSION,
  CMD_VIA_KEYMAP_GET_BUFFER,
  CMD_VIA_LIGHTING_GET_VALUE,
  CMD_VIA_LIGHTING_SAVE,
  CMD_VIA_LIGHTING_SET_VALUE,
  CMD_VIA_MACRO_GET_BUFFER,
  CMD_VIA_MACRO_GET_BUFFER_SIZE,
  CMD_VIA_MACRO_GET_COUNT,
  CMD_VIA_MACRO_SET_BUFFER,
  CMD_VIA_SET_KEYBOARD_VALUE,
  CMD_VIA_SET_KEYCODE,
  CMD_VIA_VIAL_PREFIX,
  CMD_VIAL_DYNAMIC_ENTRY_OP,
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
  DYNAMIC_VIAL_ALT_REPEAT_KEY_GET,
  DYNAMIC_VIAL_ALT_REPEAT_KEY_SET,
  DYNAMIC_VIAL_COMBO_GET,
  DYNAMIC_VIAL_COMBO_SET,
  DYNAMIC_VIAL_GET_NUMBER_OF_ENTRIES,
  DYNAMIC_VIAL_KEY_OVERRIDE_GET,
  DYNAMIC_VIAL_KEY_OVERRIDE_SET,
  DYNAMIC_VIAL_TAP_DANCE_GET,
  DYNAMIC_VIAL_TAP_DANCE_SET,
  QMK_BACKLIGHT_BRIGHTNESS,
  QMK_BACKLIGHT_EFFECT,
  QMK_RGBLIGHT_BRIGHTNESS,
  QMK_RGBLIGHT_COLOR,
  QMK_RGBLIGHT_EFFECT,
  QMK_RGBLIGHT_EFFECT_SPEED,
  VIA_LAYOUT_OPTIONS,
  VIA_SWITCH_MATRIX_STATE,
  VIALRGB_GET_INFO,
  VIALRGB_GET_MODE,
  VIALRGB_GET_SUPPORTED,
  VIALRGB_SET_MODE
} from "../../core/protocol/constants";
import type { AltRepeatKeyEntry, FiveKeycodeEntry, KeyOverrideEntry } from "../../core/protocol/dynamicEntries";
import {
  parseAltRepeatKeyEntry,
  parseFiveKeycodeEntry,
  parseKeyOverrideEntry,
  serializeAltRepeatKeyEntry,
  serializeFiveKeycodeEntry,
  serializeKeyOverrideEntry
} from "../../core/protocol/dynamicEntries";
import { HID_REPORT_LENGTH } from "./types";

export const FAKE_KEYBOARD_DEFINITION = `{
  "matrix": {
    "rows": 2,
    "cols": 2
  },
  "layouts": {
    "keymap": [
      [
        "0,0",
        "0,1"
      ],
      [
        "1,0",
        "1,1"
      ]
    ]
  }
}
`;

export type DefinitionCompressor = (definitionUtf8: Uint8Array) => Uint8Array;

export interface VirtualKeyboardOptions {
  definitionJson?: string;
  compressedDefinition?: Uint8Array;
  compressor?: DefinitionCompressor;
  rows?: number;
  cols?: number;
  layers?: number;
  macroCount?: number;
  macroBufferSize?: number;
  combos?: FiveKeycodeEntry[];
  tapDance?: FiveKeycodeEntry[];
  keyOverrides?: KeyOverrideEntry[];
  altRepeatKeys?: AltRepeatKeyEntry[];
  encoderCount?: number;
}

export class VirtualKeyboard {
  readonly definitionJson: string;
  readonly compressedDefinition: Uint8Array;
  readonly rows: number;
  readonly cols: number;
  readonly layers: number;
  readonly macroCount: number;
  readonly macroBuffer: Uint8Array;
  readonly keymap: number[][][];
  readonly encoderCount: number;
  readonly encoders: number[][][];
  readonly combos: FiveKeycodeEntry[];
  readonly tapDance: FiveKeycodeEntry[];
  readonly keyOverrides: KeyOverrideEntry[];
  readonly altRepeatKeys: AltRepeatKeyEntry[];
  readonly qmkSettings = new Map<number, Uint8Array>();
  readonly lighting = {
    rgblightBrightness: 0,
    rgblightEffect: 0,
    rgblightEffectSpeed: 0,
    rgblightColor: [0, 0] as [number, number],
    backlightBrightness: 0,
    backlightEffect: 0
  };
  readonly vialRgb = {
    protocolVersion: 1,
    maximumBrightness: 255,
    mode: 0,
    speed: 0,
    hsv: [0, 0, 0] as [number, number, number],
    supportedEffects: [0, 1, 2]
  };
  viaProtocol = 9;
  vialProtocol = 6;
  keyboardUid = 0xf00dfacedeadbeefn;
  layoutOptions = 0;
  unlockStatus = 0;
  unlockInProgress = 0;
  unlockKeys: Array<[number, number]> = [];
  matrixState = new Uint8Array(HID_REPORT_LENGTH);

  constructor(options: VirtualKeyboardOptions = {}) {
    this.definitionJson = options.definitionJson ?? FAKE_KEYBOARD_DEFINITION;
    this.rows = options.rows ?? 2;
    this.cols = options.cols ?? 2;
    this.layers = options.layers ?? 4;
    this.macroCount = options.macroCount ?? 8;
    this.encoderCount = options.encoderCount ?? 1;
    this.compressedDefinition = new Uint8Array(
      options.compressedDefinition ??
        options.compressor?.(new TextEncoder().encode(this.definitionJson)) ??
        new TextEncoder().encode(this.definitionJson)
    );
    this.macroBuffer = new Uint8Array(options.macroBufferSize ?? 512);
    this.keymap = Array.from({ length: this.layers }, () =>
      Array.from({ length: this.rows }, () => Array.from({ length: this.cols }, () => 0))
    );
    this.encoders = Array.from({ length: this.layers }, () =>
      Array.from({ length: this.encoderCount }, () => [0, 0])
    );
    this.combos = (options.combos ?? []).map((entry) => [...entry] as FiveKeycodeEntry);
    this.tapDance = (options.tapDance ?? []).map((entry) => [...entry] as FiveKeycodeEntry);
    this.keyOverrides = (options.keyOverrides ?? []).map((entry) => ({ ...entry }));
    this.altRepeatKeys = (options.altRepeatKeys ?? []).map((entry) => ({ ...entry }));
  }

  getKeymapBuffer(): Uint8Array {
    const [bytes, view] = packet(this.layers * this.rows * this.cols * 2);
    let offset = 0;
    for (let layer = 0; layer < this.layers; layer += 1) {
      for (let row = 0; row < this.rows; row += 1) {
        for (let col = 0; col < this.cols; col += 1) {
          view.setUint16(offset, this.keymap[layer]?.[row]?.[col] ?? 0, false);
          offset += 2;
        }
      }
    }
    return bytes;
  }

  setMatrixState(bytes: Uint8Array): void {
    this.matrixState.fill(0);
    this.matrixState.set(bytes.slice(0, HID_REPORT_LENGTH));
  }

  process(message: Uint8Array): Uint8Array {
    if (message.length !== HID_REPORT_LENGTH) {
      throw new RangeError(`virtual keyboard messages must be ${HID_REPORT_LENGTH} bytes`);
    }
    if (message[0] === CMD_VIA_VIAL_PREFIX) {
      return this.processVial(message);
    }
    return this.processVia(message);
  }

  private processVia(message: Uint8Array): Uint8Array {
    const view = viewOf(message);
    switch (message[0]) {
      case CMD_VIA_GET_PROTOCOL_VERSION:
        return Uint8Array.of(message[0], (this.viaProtocol >> 8) & 0xff, this.viaProtocol & 0xff);
      case CMD_VIA_GET_LAYER_COUNT:
        return Uint8Array.of(message[0], this.layers);
      case CMD_VIA_SET_KEYCODE:
        return this.setKeycode(view);
      case CMD_VIA_GET_KEYCODE:
        return this.getKeycode(view);
      case CMD_VIA_KEYMAP_GET_BUFFER:
        return this.getBufferResponse(message[0], this.getKeymapBuffer(), view.getUint16(1, false), view.getUint8(3));
      case CMD_VIA_MACRO_GET_COUNT:
        return Uint8Array.of(message[0], this.macroCount);
      case CMD_VIA_MACRO_GET_BUFFER_SIZE:
        return prefixedUint16Response(message[0], this.macroBuffer.length);
      case CMD_VIA_MACRO_GET_BUFFER:
        return this.getBufferResponse(message[0], this.macroBuffer, view.getUint16(1, false), view.getUint8(3));
      case CMD_VIA_MACRO_SET_BUFFER:
        return this.setMacroBuffer(view, message);
      case CMD_VIA_GET_KEYBOARD_VALUE:
        return this.getKeyboardValue(message[1] ?? 0);
      case CMD_VIA_SET_KEYBOARD_VALUE:
        return this.setKeyboardValue(view, message[1] ?? 0);
      case CMD_VIA_LIGHTING_GET_VALUE:
        return this.getLightingValue(message, view);
      case CMD_VIA_LIGHTING_SET_VALUE:
        return this.setLightingValue(message, view);
      case CMD_VIA_LIGHTING_SAVE:
        return new Uint8Array();
      default:
        throw new Error(`unknown VIA command 0x${(message[0] ?? 0).toString(16).padStart(2, "0")}`);
    }
  }

  private processVial(message: Uint8Array): Uint8Array {
    const view = viewOf(message);
    switch (message[1]) {
      case CMD_VIAL_GET_KEYBOARD_ID:
        return this.keyboardIdResponse();
      case CMD_VIAL_GET_SIZE:
        return uint32LeResponse(this.compressedDefinition.length);
      case CMD_VIAL_GET_DEFINITION:
        return this.definitionBlock(view.getUint32(2, true));
      case CMD_VIAL_GET_ENCODER:
        return this.getEncoder(message[2] ?? 0, message[3] ?? 0);
      case CMD_VIAL_SET_ENCODER:
        return this.setEncoder(message, view);
      case CMD_VIAL_GET_UNLOCK_STATUS:
        return this.unlockStatusResponse();
      case CMD_VIAL_UNLOCK_START:
        this.unlockInProgress = 1;
        return new Uint8Array();
      case CMD_VIAL_UNLOCK_POLL:
        this.unlockInProgress = 0;
        return Uint8Array.of(this.unlockStatus, this.unlockInProgress);
      case CMD_VIAL_LOCK:
        this.unlockStatus = 0;
        this.unlockInProgress = 0;
        return new Uint8Array();
      case CMD_VIAL_QMK_SETTINGS_QUERY:
        return this.qmkSettingsQuery(view.getUint16(2, true));
      case CMD_VIAL_QMK_SETTINGS_GET:
        return this.qmkSettingsGet(view.getUint16(2, true));
      case CMD_VIAL_QMK_SETTINGS_SET:
        return this.qmkSettingsSet(view.getUint16(2, true), message.slice(4));
      case CMD_VIAL_QMK_SETTINGS_RESET:
        this.qmkSettings.clear();
        return new Uint8Array();
      case CMD_VIAL_DYNAMIC_ENTRY_OP:
        return this.processDynamic(message);
      default:
        throw new Error(`unknown Vial command 0x${(message[1] ?? 0).toString(16).padStart(2, "0")}`);
    }
  }

  private keyboardIdResponse(): Uint8Array {
    const [bytes, view] = packet(12);
    view.setUint32(0, this.vialProtocol, true);
    view.setBigUint64(4, this.keyboardUid, true);
    return bytes;
  }

  private definitionBlock(block: number): Uint8Array {
    const start = block * HID_REPORT_LENGTH;
    return this.compressedDefinition.slice(start, start + HID_REPORT_LENGTH);
  }

  private getBufferResponse(command: number, buffer: Uint8Array, offset: number, size: number): Uint8Array {
    const out = new Uint8Array(4 + size);
    const view = viewOf(out);
    view.setUint8(0, command);
    view.setUint16(1, offset, false);
    view.setUint8(3, size);
    out.set(buffer.slice(offset, offset + size), 4);
    return out;
  }

  private setKeycode(view: DataView): Uint8Array {
    const layer = view.getUint8(1);
    const row = view.getUint8(2);
    const col = view.getUint8(3);
    this.requireKeyPosition(layer, row, col);
    this.keymap[layer]![row]![col] = view.getUint16(4, false);
    return new Uint8Array();
  }

  private getKeycode(view: DataView): Uint8Array {
    const layer = view.getUint8(1);
    const row = view.getUint8(2);
    const col = view.getUint8(3);
    this.requireKeyPosition(layer, row, col);
    return prefixedUint16Response(CMD_VIA_GET_KEYCODE, this.keymap[layer]![row]![col] ?? 0);
  }

  private requireKeyPosition(layer: number, row: number, col: number): void {
    if (layer >= this.layers || row >= this.rows || col >= this.cols) {
      throw new RangeError(`invalid key position ${layer},${row},${col}`);
    }
  }

  private setMacroBuffer(view: DataView, message: Uint8Array): Uint8Array {
    const offset = view.getUint16(1, false);
    const size = view.getUint8(3);
    this.macroBuffer.set(message.slice(4, 4 + size), offset);
    return new Uint8Array();
  }

  private getKeyboardValue(valueId: number): Uint8Array {
    if (valueId === VIA_LAYOUT_OPTIONS) {
      const [bytes, view] = packet(6);
      view.setUint8(0, CMD_VIA_GET_KEYBOARD_VALUE);
      view.setUint8(1, VIA_LAYOUT_OPTIONS);
      view.setUint32(2, this.layoutOptions, false);
      return bytes;
    }
    if (valueId === VIA_SWITCH_MATRIX_STATE) {
      return this.matrixState.slice();
    }
    return Uint8Array.of(CMD_VIA_GET_KEYBOARD_VALUE, valueId, 0);
  }

  private setKeyboardValue(view: DataView, valueId: number): Uint8Array {
    if (valueId === VIA_LAYOUT_OPTIONS) {
      this.layoutOptions = view.getUint32(2, false);
    }
    return new Uint8Array();
  }

  private getEncoder(layer: number, index: number): Uint8Array {
    this.requireEncoderPosition(layer, index);
    const [bytes, view] = packet(4);
    view.setUint16(0, this.encoders[layer]![index]![0] ?? 0, false);
    view.setUint16(2, this.encoders[layer]![index]![1] ?? 0, false);
    return bytes;
  }

  private setEncoder(message: Uint8Array, view: DataView): Uint8Array {
    const layer = message[2] ?? 0;
    const index = message[3] ?? 0;
    const direction = message[4] ?? 0;
    this.requireEncoderPosition(layer, index);
    if (direction > 1) {
      throw new RangeError(`invalid encoder direction ${direction}`);
    }
    this.encoders[layer]![index]![direction] = view.getUint16(5, false);
    return new Uint8Array();
  }

  private requireEncoderPosition(layer: number, index: number): void {
    if (layer >= this.layers || index >= this.encoderCount) {
      throw new RangeError(`invalid encoder position ${layer},${index}`);
    }
  }

  private unlockStatusResponse(): Uint8Array {
    const bytes = new Uint8Array(HID_REPORT_LENGTH);
    bytes[0] = this.unlockStatus;
    bytes[1] = this.unlockInProgress;
    for (let index = 0; index < 15; index += 1) {
      const key = this.unlockKeys[index] ?? [0xff, 0xff];
      bytes[2 + index * 2] = key[0];
      bytes[3 + index * 2] = key[1];
    }
    return bytes;
  }

  private qmkSettingsQuery(start: number): Uint8Array {
    if (start === 0xffff || this.qmkSettings.size === 0) {
      return new Uint8Array(HID_REPORT_LENGTH).fill(0xff);
    }
    const ids = [...this.qmkSettings.keys()].filter((id) => id > start).sort((a, b) => a - b);
    const [bytes, view] = packet(HID_REPORT_LENGTH);
    bytes.fill(0xff);
    ids.slice(0, HID_REPORT_LENGTH / 2).forEach((id, index) => view.setUint16(index * 2, id, true));
    return bytes;
  }

  private qmkSettingsGet(qsid: number): Uint8Array {
    const payload = this.qmkSettings.get(qsid);
    if (payload === undefined) {
      return Uint8Array.of(1);
    }
    const out = new Uint8Array(1 + payload.length);
    out[0] = 0;
    out.set(payload, 1);
    return out;
  }

  private qmkSettingsSet(qsid: number, payload: Uint8Array): Uint8Array {
    this.qmkSettings.set(qsid, payload.slice());
    return Uint8Array.of(0);
  }

  private processDynamic(message: Uint8Array): Uint8Array {
    const operation = message[2] ?? 0;
    const index = message[3] ?? 0;
    switch (operation) {
      case DYNAMIC_VIAL_GET_NUMBER_OF_ENTRIES:
        return this.dynamicCountResponse();
      case DYNAMIC_VIAL_COMBO_GET:
        return this.getFiveKeycodeEntry(this.combos, index);
      case DYNAMIC_VIAL_COMBO_SET:
        this.setFiveKeycodeEntry(this.combos, index, message.slice(4));
        return new Uint8Array();
      case DYNAMIC_VIAL_TAP_DANCE_GET:
        return this.getFiveKeycodeEntry(this.tapDance, index);
      case DYNAMIC_VIAL_TAP_DANCE_SET:
        this.setFiveKeycodeEntry(this.tapDance, index, message.slice(4));
        return new Uint8Array();
      case DYNAMIC_VIAL_KEY_OVERRIDE_GET:
        return this.getKeyOverride(index);
      case DYNAMIC_VIAL_KEY_OVERRIDE_SET:
        this.setKeyOverride(index, message.slice(4));
        return new Uint8Array();
      case DYNAMIC_VIAL_ALT_REPEAT_KEY_GET:
        return this.getAltRepeatKey(index);
      case DYNAMIC_VIAL_ALT_REPEAT_KEY_SET:
        this.setAltRepeatKey(index, message.slice(4));
        return new Uint8Array();
      default:
        throw new Error(`unsupported dynamic operation 0x${operation.toString(16).padStart(2, "0")}`);
    }
  }

  private dynamicCountResponse(): Uint8Array {
    const bytes = new Uint8Array(HID_REPORT_LENGTH);
    bytes[0] = this.tapDance.length;
    bytes[1] = this.combos.length;
    bytes[2] = this.keyOverrides.length;
    bytes[3] = this.altRepeatKeys.length;
    bytes[31] = 0b00000011;
    return bytes;
  }

  private getFiveKeycodeEntry(entries: FiveKeycodeEntry[], index: number): Uint8Array {
    const entry = entries[index];
    if (entry === undefined) {
      throw new RangeError(`dynamic entry ${index} is out of range`);
    }
    return okPayload(serializeFiveKeycodeEntry(entry));
  }

  private setFiveKeycodeEntry(entries: FiveKeycodeEntry[], index: number, payload: Uint8Array): void {
    if (entries[index] === undefined) {
      throw new RangeError(`dynamic entry ${index} is out of range`);
    }
    entries[index] = parseFiveKeycodeEntry(payload);
  }

  private getKeyOverride(index: number): Uint8Array {
    const entry = this.keyOverrides[index];
    if (entry === undefined) {
      throw new RangeError(`key override entry ${index} is out of range`);
    }
    return okPayload(serializeKeyOverrideEntry(entry));
  }

  private setKeyOverride(index: number, payload: Uint8Array): void {
    if (this.keyOverrides[index] === undefined) {
      throw new RangeError(`key override entry ${index} is out of range`);
    }
    this.keyOverrides[index] = parseKeyOverrideEntry(payload);
  }

  private getAltRepeatKey(index: number): Uint8Array {
    const entry = this.altRepeatKeys[index];
    if (entry === undefined) {
      throw new RangeError(`alt repeat key entry ${index} is out of range`);
    }
    return okPayload(serializeAltRepeatKeyEntry(entry));
  }

  private setAltRepeatKey(index: number, payload: Uint8Array): void {
    if (this.altRepeatKeys[index] === undefined) {
      throw new RangeError(`alt repeat key entry ${index} is out of range`);
    }
    this.altRepeatKeys[index] = parseAltRepeatKeyEntry(payload);
  }

  private getLightingValue(message: Uint8Array, view: DataView): Uint8Array {
    const valueId = message[1] ?? 0;
    if (valueId === VIALRGB_GET_INFO) {
      const [bytes, info] = packet(5);
      bytes[0] = CMD_VIA_LIGHTING_GET_VALUE;
      bytes[1] = valueId;
      info.setUint16(2, this.vialRgb.protocolVersion, true);
      bytes[4] = this.vialRgb.maximumBrightness;
      return bytes;
    }
    if (valueId === VIALRGB_GET_SUPPORTED) {
      const start = view.getUint16(2, true);
      const effects = this.vialRgb.supportedEffects.filter((effect) => effect > start);
      const [bytes, out] = packet(HID_REPORT_LENGTH);
      bytes.fill(0xff);
      bytes[0] = CMD_VIA_LIGHTING_GET_VALUE;
      bytes[1] = valueId;
      effects.slice(0, (HID_REPORT_LENGTH - 2) / 2).forEach((effect, index) => out.setUint16(2 + index * 2, effect, true));
      return bytes;
    }
    if (valueId === VIALRGB_GET_MODE) {
      const [bytes, out] = packet(8);
      bytes[0] = CMD_VIA_LIGHTING_GET_VALUE;
      bytes[1] = valueId;
      out.setUint16(2, this.vialRgb.mode, true);
      bytes[4] = this.vialRgb.speed;
      bytes[5] = this.vialRgb.hsv[0];
      bytes[6] = this.vialRgb.hsv[1];
      bytes[7] = this.vialRgb.hsv[2];
      return bytes;
    }
    const scalar = this.getQmkLightingScalar(valueId);
    return Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, valueId, scalar[0], scalar[1] ?? 0);
  }

  private setLightingValue(message: Uint8Array, view: DataView): Uint8Array {
    const valueId = message[1] ?? 0;
    if (valueId === VIALRGB_SET_MODE) {
      this.vialRgb.mode = view.getUint16(2, true);
      this.vialRgb.speed = message[4] ?? 0;
      this.vialRgb.hsv = [message[5] ?? 0, message[6] ?? 0, message[7] ?? 0];
      return new Uint8Array();
    }
    switch (valueId) {
      case QMK_RGBLIGHT_BRIGHTNESS:
        this.lighting.rgblightBrightness = message[2] ?? 0;
        break;
      case QMK_RGBLIGHT_EFFECT:
        this.lighting.rgblightEffect = message[2] ?? 0;
        break;
      case QMK_RGBLIGHT_EFFECT_SPEED:
        this.lighting.rgblightEffectSpeed = message[2] ?? 0;
        break;
      case QMK_RGBLIGHT_COLOR:
        this.lighting.rgblightColor = [message[2] ?? 0, message[3] ?? 0];
        break;
      case QMK_BACKLIGHT_BRIGHTNESS:
        this.lighting.backlightBrightness = message[2] ?? 0;
        break;
      case QMK_BACKLIGHT_EFFECT:
        this.lighting.backlightEffect = message[2] ?? 0;
        break;
      default:
        break;
    }
    return new Uint8Array();
  }

  private getQmkLightingScalar(valueId: number): [number] | [number, number] {
    switch (valueId) {
      case QMK_RGBLIGHT_BRIGHTNESS:
        return [this.lighting.rgblightBrightness];
      case QMK_RGBLIGHT_EFFECT:
        return [this.lighting.rgblightEffect];
      case QMK_RGBLIGHT_EFFECT_SPEED:
        return [this.lighting.rgblightEffectSpeed];
      case QMK_RGBLIGHT_COLOR:
        return this.lighting.rgblightColor;
      case QMK_BACKLIGHT_BRIGHTNESS:
        return [this.lighting.backlightBrightness];
      case QMK_BACKLIGHT_EFFECT:
        return [this.lighting.backlightEffect];
      default:
        return [0];
    }
  }
}

function packet(length: number): [Uint8Array, DataView] {
  const bytes = new Uint8Array(length);
  return [bytes, viewOf(bytes)];
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function uint32LeResponse(value: number): Uint8Array {
  const [bytes, view] = packet(4);
  view.setUint32(0, value, true);
  return bytes;
}

function prefixedUint16Response(command: number, value: number): Uint8Array {
  const [bytes, view] = packet(3);
  view.setUint8(0, command);
  view.setUint16(1, value, false);
  return bytes;
}

function okPayload(payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(1 + payload.length);
  out[0] = 0;
  out.set(payload, 1);
  return out;
}

