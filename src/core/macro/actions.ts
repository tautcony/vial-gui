import type { MacroKeycode } from "./keycodes";
import { macrosSerialize } from "./serialization";

export type MacroKeycodeInput = string | number | MacroKeycode;

export type SavedMacroAction =
  | ["text", string]
  | ["tap", ...MacroKeycodeInput[]]
  | ["down", ...MacroKeycodeInput[]]
  | ["up", ...MacroKeycodeInput[]]
  | ["delay", number];

export interface ActionText {
  readonly tag: "text";
  readonly text: string;
}

export interface ActionTap {
  readonly tag: "tap";
  readonly sequence: readonly MacroKeycodeInput[];
}

export interface ActionDown {
  readonly tag: "down";
  readonly sequence: readonly MacroKeycodeInput[];
}

export interface ActionUp {
  readonly tag: "up";
  readonly sequence: readonly MacroKeycodeInput[];
}

export interface ActionDelay {
  readonly tag: "delay";
  readonly delay: number;
}

export type MacroSequenceAction = ActionTap | ActionDown | ActionUp;
export type MacroAction = ActionText | MacroSequenceAction | ActionDelay;
export type Macro = readonly MacroAction[];

export function text(textValue = ""): ActionText {
  return { tag: "text", text: textValue };
}

export function tap(sequence: readonly MacroKeycodeInput[] = []): ActionTap {
  return { tag: "tap", sequence: [...sequence] };
}

export function down(sequence: readonly MacroKeycodeInput[] = []): ActionDown {
  return { tag: "down", sequence: [...sequence] };
}

export function up(sequence: readonly MacroKeycodeInput[] = []): ActionUp {
  return { tag: "up", sequence: [...sequence] };
}

export function delay(delayValue = 0): ActionDelay {
  return { tag: "delay", delay: delayValue };
}

export function saveMacroAction(action: MacroAction): SavedMacroAction {
  switch (action.tag) {
    case "text":
      return ["text", action.text];
    case "tap":
    case "down":
    case "up":
      return [action.tag, ...action.sequence];
    case "delay":
      return ["delay", action.delay];
  }
}

export function restoreMacroAction(action: readonly unknown[]): MacroAction | undefined {
  const [tag, ...args] = action;

  switch (tag) {
    case "text":
      return text(typeof args[0] === "string" ? args[0] : "");
    case "tap":
      return tap(args as MacroKeycodeInput[]);
    case "down":
      return down(args as MacroKeycodeInput[]);
    case "up":
      return up(args as MacroKeycodeInput[]);
    case "delay":
      return delay(typeof args[0] === "number" ? args[0] : 0);
    default:
      return undefined;
  }
}

export function saveMacros(macros: readonly Macro[]): SavedMacroAction[][] {
  return macros.map((macro) => macro.map(saveMacroAction));
}

export function restoreMacros(
  savedMacros: unknown,
  macroCount: number,
  macroMemory: number,
  vialProtocol: number
): Uint8Array | undefined {
  if (!Array.isArray(savedMacros)) {
    return undefined;
  }

  const macros: Macro[] = savedMacros.slice(0, macroCount).map((macro) => {
    if (!Array.isArray(macro)) {
      return [];
    }

    return macro.flatMap((action) => {
      if (!Array.isArray(action)) {
        return [];
      }

      const restored = restoreMacroAction(action);
      return restored === undefined ? [] : [restored];
    });
  });

  while (macros.length < macroCount) {
    macros.push([]);
  }

  return macrosSerialize(macros, macroCount, vialProtocol).slice(0, macroMemory);
}
