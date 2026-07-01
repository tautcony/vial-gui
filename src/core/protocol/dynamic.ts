import {
  CMD_VIA_VIAL_PREFIX,
  CMD_VIAL_DYNAMIC_ENTRY_OP,
  DYNAMIC_VIAL_GET_NUMBER_OF_ENTRIES,
  VIAL_PROTOCOL_KEY_OVERRIDE
} from "./constants";

export type SupportedDynamicFeature = "caps_word" | "layer_lock" | "persistent_default_layer" | "repeat_key";

export interface DynamicEntryCounts {
  tapDanceCount: number;
  comboCount: number;
  keyOverrideCount: number;
  altRepeatKeyCount: number;
  supportedFeatures: SupportedDynamicFeature[];
}

function assertByte(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xff) {
    throw new RangeError(`${name} must be an integer from 0 to 255`);
  }
}

export function buildDynamicEntryCountQueryCommand(): Uint8Array {
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_DYNAMIC_ENTRY_OP, DYNAMIC_VIAL_GET_NUMBER_OF_ENTRIES);
}

export function buildDynamicEntryGetCommand(operation: number, index: number): Uint8Array {
  assertByte("operation", operation);
  assertByte("index", index);
  return Uint8Array.of(CMD_VIA_VIAL_PREFIX, CMD_VIAL_DYNAMIC_ENTRY_OP, operation, index);
}

export function buildDynamicEntrySetCommand(operation: number, index: number, payload: Uint8Array): Uint8Array {
  assertByte("operation", operation);
  assertByte("index", index);
  const bytes = new Uint8Array(4 + payload.length);
  bytes.set([CMD_VIA_VIAL_PREFIX, CMD_VIAL_DYNAMIC_ENTRY_OP, operation, index], 0);
  bytes.set(payload, 4);
  return bytes;
}

export function parseDynamicEntryCounts(response: Uint8Array, vialProtocol: number): DynamicEntryCounts {
  if (response.length < 4) {
    throw new RangeError("dynamic entry count response must contain at least four bytes");
  }

  const features: SupportedDynamicFeature[] = [];
  const featureBits = response[response.length - 1] ?? 0;
  if ((featureBits & (1 << 0)) !== 0) {
    features.push("caps_word");
  }
  if ((featureBits & (1 << 1)) !== 0) {
    features.push("layer_lock");
  }
  if (vialProtocol >= VIAL_PROTOCOL_KEY_OVERRIDE) {
    features.push("persistent_default_layer");
  }
  if ((response[3] ?? 0) > 0) {
    features.push("repeat_key");
  }

  return {
    tapDanceCount: response[0] ?? 0,
    comboCount: response[1] ?? 0,
    keyOverrideCount: response[2] ?? 0,
    altRepeatKeyCount: response[3] ?? 0,
    supportedFeatures: features
  };
}
