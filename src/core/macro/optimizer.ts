import type { MacroKeycodeInput } from "./actions";
import { getPrintableMacroKeycode, resolveMacroKeycode } from "./keycodes";

export interface KeyDown {
  readonly kind: "down";
  readonly keycode: MacroKeycodeInput;
}

export interface KeyUp {
  readonly kind: "up";
  readonly keycode: MacroKeycodeInput;
}

export interface KeyTap {
  readonly kind: "tap";
  readonly keycode: MacroKeycodeInput;
}

export interface KeyString {
  readonly kind: "string";
  readonly string: string;
}

export type MacroKeyEvent = KeyDown | KeyUp | KeyTap | KeyString;

export function keyDown(keycode: MacroKeycodeInput): KeyDown {
  return { kind: "down", keycode };
}

export function keyUp(keycode: MacroKeycodeInput): KeyUp {
  return { kind: "up", keycode };
}

export function keyTap(keycode: MacroKeycodeInput): KeyTap {
  return { kind: "tap", keycode };
}

export function keyString(string: string): KeyString {
  return { kind: "string", string };
}

function sameKeycode(left: MacroKeycodeInput, right: MacroKeycodeInput): boolean {
  return resolveMacroKeycode(left) === resolveMacroKeycode(right);
}

function sameEvent(left: MacroKeyEvent, right: MacroKeyEvent): boolean {
  if (left.kind !== right.kind) {
    return false;
  }

  if (left.kind === "string" || right.kind === "string") {
    return left.kind === "string" && right.kind === "string" && left.string === right.string;
  }

  return sameKeycode(left.keycode, right.keycode);
}

export function removeRepeats(sequence: readonly MacroKeyEvent[]): MacroKeyEvent[] {
  const out: MacroKeyEvent[] = [];

  for (const event of sequence) {
    if ((event.kind === "down" || event.kind === "up") && out.length > 0) {
      const previous = out.at(-1);
      if (previous !== undefined && sameEvent(event, previous)) {
        continue;
      }
    }

    out.push(event);
  }

  return out;
}

export function replaceWithTap(sequence: readonly MacroKeyEvent[]): MacroKeyEvent[] {
  const out: MacroKeyEvent[] = [];
  const pending = [...sequence];

  while (pending.length > 0) {
    const first = pending[0];
    const second = pending[1];

    if (
      first?.kind === "down" &&
      second?.kind === "up" &&
      sameKeycode(first.keycode, second.keycode)
    ) {
      out.push(keyTap(first.keycode));
      pending.splice(0, 2);
    } else {
      out.push(pending.shift() as MacroKeyEvent);
    }
  }

  return out;
}

function printableTap(event: MacroKeyEvent): string | undefined {
  if (event.kind !== "tap") {
    return undefined;
  }

  return getPrintableMacroKeycode(event.keycode);
}

export function replaceWithString(sequence: readonly MacroKeyEvent[]): MacroKeyEvent[] {
  const out: MacroKeyEvent[] = [];
  const pending = [...sequence];

  while (pending.length > 0) {
    const first = pending[0];
    const second = pending[1];
    const firstPrintable = first === undefined ? undefined : printableTap(first);
    const secondPrintable = second === undefined ? undefined : printableTap(second);

    if (firstPrintable !== undefined && secondPrintable !== undefined) {
      let current = firstPrintable + secondPrintable;
      pending.splice(0, 2);

      while (pending.length > 0) {
        const next = pending[0];
        const printable = next === undefined ? undefined : printableTap(next);
        if (printable === undefined) {
          break;
        }
        current += printable;
        pending.shift();
      }

      out.push(keyString(current));
    } else {
      out.push(pending.shift() as MacroKeyEvent);
    }
  }

  return out;
}

export function macroOptimize(sequence: readonly MacroKeyEvent[]): MacroKeyEvent[] {
  return replaceWithString(replaceWithTap(removeRepeats(sequence)));
}
