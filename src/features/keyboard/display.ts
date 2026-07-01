import type { KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";

export interface KeyboardKeyDisplayInfo {
  outerLabel: string;
  innerLabel: string;
  tooltip?: string;
  overridden: boolean;
}

export interface KeyboardKeyDisplayInput {
  qmkId?: string;
  keycode?: string | number;
  registry?: KeycodeRegistry;
  display?: KeycodeDisplay;
}

function serializedKeycode(input: KeyboardKeyDisplayInput): string | undefined {
  if (!input.registry) {
    return input.qmkId ?? (typeof input.keycode === "string" ? input.keycode : undefined);
  }
  if (input.qmkId !== undefined) {
    return input.registry.serialize(input.registry.deserialize(input.qmkId));
  }
  if (input.keycode !== undefined) {
    return input.registry.serialize(input.registry.deserialize(input.keycode));
  }
  return undefined;
}

export function resolveKeyboardKeyDisplay(input: KeyboardKeyDisplayInput): KeyboardKeyDisplayInfo | undefined {
  const qmkId = serializedKeycode(input);
  if (!qmkId || !input.registry) {
    return undefined;
  }

  const display = input.display ?? new KeycodeDisplay(input.registry);
  const tooltip = input.registry.tooltip(qmkId);
  const info: KeyboardKeyDisplayInfo = {
    outerLabel: display.getLabel(qmkId),
    innerLabel: input.registry.isMask(qmkId) ? display.getMaskLabel(qmkId) : "",
    overridden:
      display.codeIsOverridden(qmkId) ||
      (input.registry.isMask(qmkId) && display.codeIsOverridden(input.registry.findInnerKeycode(qmkId)?.qmkId ?? qmkId)),
  };
  if (tooltip !== undefined) {
    info.tooltip = tooltip;
  }
  return info;
}
