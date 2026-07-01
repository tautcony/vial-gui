import { down, delay, tap, text, up, type Macro, type MacroAction, type MacroSequenceAction } from "./actions";
import { resolveMacroKeycode, serializeMacroKeycode } from "./keycodes";

export const VIAL_PROTOCOL_ADVANCED_MACROS = 2;

export const SS_QMK_PREFIX = 1;
export const SS_TAP_CODE = 1;
export const SS_DOWN_CODE = 2;
export const SS_UP_CODE = 3;
export const SS_DELAY_CODE = 4;
export const VIAL_MACRO_EXT_TAP = 5;
export const VIAL_MACRO_EXT_DOWN = 6;
export const VIAL_MACRO_EXT_UP = 7;

const textEncoder = new TextEncoder();

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;

  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }

  return out;
}

function sequencePrefix(action: MacroSequenceAction, keycode: number): number {
  if (keycode >= 256) {
    switch (action.tag) {
      case "tap":
        return VIAL_MACRO_EXT_TAP;
      case "down":
        return VIAL_MACRO_EXT_DOWN;
      case "up":
        return VIAL_MACRO_EXT_UP;
    }
  }

  switch (action.tag) {
    case "tap":
      return SS_TAP_CODE;
    case "down":
      return SS_DOWN_CODE;
    case "up":
      return SS_UP_CODE;
  }
}

function encodeSequence(action: MacroSequenceAction, vialProtocol: number): Uint8Array {
  const bytes: number[] = [];

  for (const keycodeInput of action.sequence) {
    if (vialProtocol >= VIAL_PROTOCOL_ADVANCED_MACROS) {
      bytes.push(SS_QMK_PREFIX);
    }

    let keycode = resolveMacroKeycode(keycodeInput);
    bytes.push(sequencePrefix(action, keycode));

    if (keycode < 256) {
      bytes.push(keycode);
    } else {
      if (keycode % 256 === 0) {
        keycode = 0xff00 | (keycode >> 8);
      }
      bytes.push(keycode & 0xff, (keycode >> 8) & 0xff);
    }
  }

  return Uint8Array.from(bytes);
}

export function macroSerialize(macro: Macro, vialProtocol: number): Uint8Array {
  const chunks = macro.map((action) => actionSerialize(action, vialProtocol));
  return concatBytes(chunks);
}

export function actionSerialize(action: MacroAction, vialProtocol: number): Uint8Array {
  switch (action.tag) {
    case "text":
      return textEncoder.encode(action.text);
    case "tap":
    case "down":
    case "up":
      return encodeSequence(action, vialProtocol);
    case "delay": {
      if (vialProtocol < VIAL_PROTOCOL_ADVANCED_MACROS) {
        throw new Error("ActionDelay can only be used with vialProtocol >= 2");
      }
      const delayValue = action.delay;
      return Uint8Array.from([
        SS_QMK_PREFIX,
        SS_DELAY_CODE,
        (delayValue % 255) + 1,
        Math.floor(delayValue / 255) + 1
      ]);
    }
  }
}

interface SequenceToken {
  readonly type: "sequence";
  readonly code: typeof SS_TAP_CODE | typeof SS_DOWN_CODE | typeof SS_UP_CODE;
  readonly keycodes: number[];
}

interface TextToken {
  readonly type: "text";
  text: string;
}

interface DelayToken {
  readonly type: "delay";
  readonly delay: number;
}

type MacroToken = SequenceToken | TextToken | DelayToken;

function appendText(sequence: MacroToken[], ch: string): void {
  const previous = sequence.at(-1);
  if (previous?.type === "text") {
    previous.text += ch;
  } else {
    sequence.push({ type: "text", text: ch });
  }
}

function appendKeycode(
  sequence: MacroToken[],
  code: typeof SS_TAP_CODE | typeof SS_DOWN_CODE | typeof SS_UP_CODE,
  keycode: number
): void {
  const previous = sequence.at(-1);
  if (previous?.type === "sequence" && previous.code === code) {
    previous.keycodes.push(keycode);
  } else {
    sequence.push({ type: "sequence", code, keycodes: [keycode] });
  }
}

function tokensToActions(sequence: readonly MacroToken[]): MacroAction[] {
  const actions: MacroAction[] = [];

  for (const token of sequence) {
    switch (token.type) {
      case "text":
        actions.push(text(token.text));
        break;
      case "delay":
        actions.push(delay(token.delay));
        break;
      case "sequence": {
        const keycodes = token.keycodes.map(serializeMacroKeycode);
        switch (token.code) {
          case SS_TAP_CODE:
            actions.push(tap(keycodes));
            break;
          case SS_DOWN_CODE:
            actions.push(down(keycodes));
            break;
          case SS_UP_CODE:
            actions.push(up(keycodes));
            break;
        }
      }
    }
  }

  return actions;
}

export function macroDeserializeV1(data: Uint8Array | readonly number[]): MacroAction[] {
  const bytes = [...data];
  const sequence: MacroToken[] = [];

  while (bytes.length > 0) {
    const code = bytes[0];
    if (code === SS_TAP_CODE || code === SS_DOWN_CODE || code === SS_UP_CODE) {
      if (bytes.length < 2) {
        break;
      }
      appendKeycode(sequence, code, bytes[1] as number);
      bytes.splice(0, 2);
    } else {
      appendText(sequence, String.fromCharCode(code as number));
      bytes.shift();
    }
  }

  return tokensToActions(sequence);
}

export function macroDeserializeV2(data: Uint8Array | readonly number[]): MacroAction[] {
  const bytes = [...data];
  const sequence: MacroToken[] = [];

  while (bytes.length > 0) {
    if (bytes[0] === SS_QMK_PREFIX) {
      if (bytes.length < 2) {
        break;
      }

      let action = bytes[1];

      if (
        action === SS_TAP_CODE ||
        action === SS_DOWN_CODE ||
        action === SS_UP_CODE ||
        action === VIAL_MACRO_EXT_TAP ||
        action === VIAL_MACRO_EXT_DOWN ||
        action === VIAL_MACRO_EXT_UP
      ) {
        let length = 3;
        let keycode = 0;

        if (action === SS_TAP_CODE || action === SS_DOWN_CODE || action === SS_UP_CODE) {
          if (bytes.length < 3) {
            break;
          }
          keycode = bytes[2] as number;
        } else {
          if (bytes.length < 4) {
            break;
          }
          action =
            action === VIAL_MACRO_EXT_TAP
              ? SS_TAP_CODE
              : action === VIAL_MACRO_EXT_DOWN
                ? SS_DOWN_CODE
                : SS_UP_CODE;
          length = 4;
          keycode = ((bytes[3] as number) << 8) | (bytes[2] as number);
          if (keycode > 0xff00) {
            keycode = (keycode & 0xff) << 8;
          }
        }

        appendKeycode(
          sequence,
          action as typeof SS_TAP_CODE | typeof SS_DOWN_CODE | typeof SS_UP_CODE,
          keycode
        );
        bytes.splice(0, length);
      } else if (action === SS_DELAY_CODE) {
        if (bytes.length < 4) {
          break;
        }
        sequence.push({ type: "delay", delay: ((bytes[2] as number) - 1) + ((bytes[3] as number) - 1) * 255 });
        bytes.splice(0, 4);
      } else {
        bytes.splice(0, 2);
      }
    } else {
      appendText(sequence, String.fromCharCode(bytes[0] as number));
      bytes.shift();
    }
  }

  return tokensToActions(sequence);
}

export function macroDeserialize(data: Uint8Array | readonly number[], vialProtocol: number): MacroAction[] {
  return vialProtocol >= VIAL_PROTOCOL_ADVANCED_MACROS
    ? macroDeserializeV2(data)
    : macroDeserializeV1(data);
}

export function macrosSerialize(macros: readonly Macro[], macroCount: number, vialProtocol: number): Uint8Array {
  if (macros.length !== macroCount) {
    throw new Error(`expected array with ${macroCount} macros, got ${macros.length} macros`);
  }

  const chunks: Uint8Array[] = [];
  macros.forEach((macro, index) => {
    if (index > 0) {
      chunks.push(Uint8Array.of(0));
    }
    chunks.push(macroSerialize(macro, vialProtocol));
  });
  chunks.push(Uint8Array.of(0));

  return concatBytes(chunks);
}

export function macrosDeserialize(
  data: Uint8Array | readonly number[],
  macroCount: number,
  vialProtocol: number
): MacroAction[][] {
  const macros: number[][] = [[]];

  for (const byte of data) {
    if (byte === 0) {
      macros.push([]);
    } else {
      macros.at(-1)?.push(byte);
    }
  }

  while (macros.length < macroCount) {
    macros.push([]);
  }

  return macros.slice(0, macroCount).map((macro) => macroDeserialize(macro, vialProtocol));
}
