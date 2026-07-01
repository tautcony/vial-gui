export interface MacroKeycode {
  readonly qmkId: string;
  readonly value: number;
  readonly printable?: string;
}

const KEYCODES: readonly MacroKeycode[] = [
  { qmkId: "KC_A", value: 0x04, printable: "a" },
  { qmkId: "KC_B", value: 0x05, printable: "b" },
  { qmkId: "KC_C", value: 0x06, printable: "c" },
  { qmkId: "CMB_TOG", value: 0x5cf9 }
];

const keycodesById = new Map(KEYCODES.map((keycode) => [keycode.qmkId, keycode]));
const keycodesByValue = new Map(KEYCODES.map((keycode) => [keycode.value, keycode]));

function assertUint16(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xffff) {
    throw new RangeError(`expected a uint16 keycode, got ${value}`);
  }
}

export function resolveMacroKeycode(keycode: string | number | MacroKeycode): number {
  if (typeof keycode === "number") {
    assertUint16(keycode);
    return keycode;
  }

  if (typeof keycode === "object") {
    assertUint16(keycode.value);
    return keycode.value;
  }

  const known = keycodesById.get(keycode);
  if (known !== undefined) {
    return known.value;
  }

  const trimmed = keycode.trim();
  const numeric = /^0x[0-9a-f]+$/i.test(trimmed)
    ? Number.parseInt(trimmed.slice(2), 16)
    : /^\d+$/.test(trimmed)
      ? Number.parseInt(trimmed, 10)
      : Number.NaN;

  if (Number.isFinite(numeric)) {
    assertUint16(numeric);
    return numeric;
  }

  return 0;
}

export function serializeMacroKeycode(value: number): string {
  assertUint16(value);
  return keycodesByValue.get(value)?.qmkId ?? `0x${value.toString(16)}`;
}

export function findMacroKeycode(keycode: string | number | MacroKeycode): MacroKeycode {
  const value = resolveMacroKeycode(keycode);
  return keycodesByValue.get(value) ?? { qmkId: serializeMacroKeycode(value), value };
}

export function isPrintableMacroKeycode(keycode: string | number | MacroKeycode): boolean {
  return findMacroKeycode(keycode).printable !== undefined;
}

export function getPrintableMacroKeycode(keycode: string | number | MacroKeycode): string | undefined {
  return findMacroKeycode(keycode).printable;
}
