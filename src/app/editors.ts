export type EditorId =
  | "keymap"
  | "layout"
  | "macros"
  | "lighting"
  | "tap-dance"
  | "combos"
  | "key-overrides"
  | "alt-repeat-key"
  | "qmk-settings"
  | "matrix-tester"
  | "firmware-updater";

export interface EditorDefinition {
  readonly id: EditorId;
  readonly label: string;
  readonly requiresVialKeyboard?: boolean;
  readonly requiresUnlocked?: boolean;
}

export interface EditorTabState {
  readonly id: EditorId;
  readonly label: string;
  readonly visible: boolean;
  readonly valid: boolean;
  readonly dirty: boolean;
}

export interface EditorRegistryState {
  readonly activeEditorId?: EditorId;
  readonly tabs: readonly EditorTabState[];
}

export const DEFAULT_EDITOR_DEFINITIONS: readonly EditorDefinition[] = [
  { id: "keymap", label: "Keymap" },
  { id: "layout", label: "Layout" },
  { id: "macros", label: "Macros", requiresVialKeyboard: true },
  { id: "lighting", label: "Lighting" },
  { id: "tap-dance", label: "Tap Dance", requiresVialKeyboard: true },
  { id: "combos", label: "Combos", requiresVialKeyboard: true },
  { id: "key-overrides", label: "Key Overrides", requiresVialKeyboard: true },
  { id: "alt-repeat-key", label: "Alt Repeat Key", requiresVialKeyboard: true },
  { id: "qmk-settings", label: "QMK Settings", requiresVialKeyboard: true },
  { id: "matrix-tester", label: "Matrix tester" },
  { id: "firmware-updater", label: "Firmware updater" }
];

export function createEditorRegistryState(
  tabs: readonly EditorTabState[] = DEFAULT_EDITOR_DEFINITIONS.map((editor) => ({
    id: editor.id,
    label: editor.label,
    visible: true,
    valid: true,
    dirty: false
  }))
): EditorRegistryState {
  const activeEditorId = tabs.find((tab) => tab.visible && tab.valid)?.id;
  if (activeEditorId === undefined) {
    return { tabs };
  }

  return {
    activeEditorId,
    tabs
  };
}
