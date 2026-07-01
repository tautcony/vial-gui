import { keymaps } from "../core/keymaps";
import { VIAL_THEME_NAMES, type VialThemeName } from "./theme";

export type AppPlatform = "desktop" | "web";

export type MenuId = "file" | "security" | "keyboard-layout" | "theme" | "about";

export type MenuActionId =
  | "file.load-layout"
  | "file.save-layout"
  | "file.sideload-via-json"
  | "file.download-via-definitions"
  | "file.load-dummy-json"
  | "file.exit"
  | "security.unlock"
  | "security.lock"
  | "security.reboot-bootloader"
  | `keyboard-layout.${string}`
  | `theme.${string}`
  | "about.keyboard"
  | "about.vial";

export type MenuItem =
  | MenuAction
  | {
      readonly type: "separator";
    };

export interface MenuAction {
  readonly type: "action";
  readonly id: MenuActionId;
  readonly command?: MenuActionId;
  readonly label: string;
  readonly shortcut?: string;
  readonly checkable?: boolean;
  readonly checked?: boolean;
  readonly enabled: boolean;
  readonly visible: boolean;
  readonly visibleOn: readonly AppPlatform[];
  readonly requiresVialKeyboard?: boolean;
}

export interface MenuDefinition {
  readonly id: MenuId;
  readonly label: string;
  readonly visible: boolean;
  readonly visibleOn: readonly AppPlatform[];
  readonly requiresVialKeyboard?: boolean;
  readonly items: readonly MenuItem[];
}

export interface CreateAppMenuModelOptions {
  readonly platform?: AppPlatform;
  readonly selectedKeymap?: string;
  readonly selectedTheme?: VialThemeName;
  readonly hasVialKeyboard?: boolean;
  readonly keyboardTitle?: string;
}

export const DESKTOP_ONLY = ["desktop"] as const;
export const ALL_PLATFORMS = ["desktop", "web"] as const;

export const LEGACY_KEYBOARD_LAYOUT_NAMES = [
  "QWERTY",
  "Brazilian (QWERTY)",
  "Canadian CSA (QWERTY)",
  "Colemak",
  "Colemak DH (ANSI)",
  "Colemak DH (ISO)",
  "Colemak DH (Matrix)",
  "Croatian (QWERTZ)",
  "Danish (QWERTY)",
  "Dvorak",
  "EurKey (QWERTY)",
  "French (AZERTY)",
  "French (MAC)",
  "French (BEPO)",
  "German (QWERTZ)",
  "Hebrew (Standard)",
  "Hungarian (QWERTZ)",
  "Italian (QWERTY)",
  "Japanese (QWERTY)",
  "Latin American (QWERTY)",
  "Norwegian (QWERTY)",
  "Portuguese (QWERTY)",
  "Polish (QWERTY)",
  "Russian (JCUKEN)",
  "Slovak (QWERTY)",
  "Spanish (QWERTY)",
  "Spanish (Dvorak)",
  "Swedish (QWERTY)",
  "Swedish (SWERTY)",
  "Swiss (QWERTZ)",
  "Turkish (QWERTY)",
  "UK (QWERTY)",
  "Ukrainian (JCUKEN)",
  "US - International (QWERTY)"
] as const;

const KEYMAP_NAMES = mergeKeymapNames(LEGACY_KEYBOARD_LAYOUT_NAMES, keymaps.map((keymap) => keymap.name));

function mergeKeymapNames(
  legacyNames: readonly string[],
  migratedNames: readonly string[]
): readonly string[] {
  return Array.from(new Set([...legacyNames, ...migratedNames]));
}

function action(
  definition: Omit<MenuAction, "type" | "command" | "enabled" | "visible" | "visibleOn"> & {
    readonly command?: MenuActionId;
    readonly enabled?: boolean;
    readonly visible?: boolean;
    readonly visibleOn?: readonly AppPlatform[];
  }
): MenuAction {
  return {
    type: "action",
    command: definition.command ?? definition.id,
    enabled: true,
    visible: true,
    visibleOn: ALL_PLATFORMS,
    ...definition
  };
}

function separator(): MenuItem {
  return { type: "separator" };
}

export function createAppMenuModel(options: CreateAppMenuModelOptions = {}): readonly MenuDefinition[] {
  const platform = options.platform ?? "desktop";
  const selectedKeymap = options.selectedKeymap ?? "QWERTY";
  const selectedTheme = options.selectedTheme ?? "Dark";
  const hasVialKeyboard = options.hasVialKeyboard ?? false;
  const keyboardTitle = options.keyboardTitle ?? "Keyboard";

  return [
    {
      id: "file",
      label: "File",
      visible: true,
      visibleOn: ALL_PLATFORMS,
      items: [
        action({ id: "file.load-layout", label: "Load saved layout...", shortcut: "Ctrl+O" }),
        action({ id: "file.save-layout", label: "Save current layout...", shortcut: "Ctrl+S" }),
        separator(),
        action({
          id: "file.sideload-via-json",
          label: "Sideload VIA JSON...",
          visible: platform === "desktop",
          visibleOn: DESKTOP_ONLY
        }),
        action({
          id: "file.download-via-definitions",
          label: "Download VIA definitions",
          visible: platform === "desktop",
          visibleOn: DESKTOP_ONLY
        }),
        action({
          id: "file.load-dummy-json",
          label: "Load dummy JSON...",
          visible: platform === "desktop",
          visibleOn: DESKTOP_ONLY
        }),
        separator(),
        action({
          id: "file.exit",
          label: "Exit",
          shortcut: "Ctrl+Q",
          visible: platform === "desktop",
          visibleOn: DESKTOP_ONLY
        })
      ]
    },
    {
      id: "keyboard-layout",
      label: "Keyboard layout",
      visible: true,
      visibleOn: ALL_PLATFORMS,
      items: KEYMAP_NAMES.map((name) =>
        action({
          id: `keyboard-layout.${name}`,
          label: name,
          checkable: true,
          checked: name === selectedKeymap
        })
      )
    },
    {
      id: "security",
      label: "Security",
      visible: hasVialKeyboard,
      visibleOn: ALL_PLATFORMS,
      requiresVialKeyboard: true,
      items: [
        action({
          id: "security.unlock",
          label: "Unlock",
          shortcut: "Ctrl+U",
          visible: hasVialKeyboard,
          requiresVialKeyboard: true
        }),
        action({
          id: "security.lock",
          label: "Lock",
          shortcut: "Ctrl+L",
          visible: hasVialKeyboard,
          requiresVialKeyboard: true
        }),
        separator(),
        action({
          id: "security.reboot-bootloader",
          label: "Reboot to bootloader",
          shortcut: "Ctrl+B",
          visible: hasVialKeyboard,
          requiresVialKeyboard: true
        })
      ]
    },
    {
      id: "theme",
      label: "Theme",
      visible: platform === "desktop",
      visibleOn: DESKTOP_ONLY,
      items: VIAL_THEME_NAMES.map((name) =>
        action({
          id: `theme.${name}`,
          label: name,
          checkable: true,
          checked: name === selectedTheme,
          visible: platform === "desktop",
          visibleOn: DESKTOP_ONLY
        })
      )
    },
    {
      id: "about",
      label: "About",
      visible: true,
      visibleOn: ALL_PLATFORMS,
      items: [
        action({
          id: "about.keyboard",
          label: `About ${keyboardTitle}...`,
          visible: hasVialKeyboard,
          requiresVialKeyboard: true
        }),
        action({ id: "about.vial", label: "About Vial..." })
      ]
    }
  ];
}

export function getVisibleMenuModel(menus: readonly MenuDefinition[]): readonly MenuDefinition[] {
  return menus
    .filter((menu) => menu.visible)
    .map((menu) => ({
      ...menu,
      items: trimSeparators(menu.items.filter((item) => item.type === "separator" || item.visible))
    }));
}

function trimSeparators(items: readonly MenuItem[]): readonly MenuItem[] {
  const trimmed: MenuItem[] = [];
  let previousWasSeparator = true;

  for (const item of items) {
    if (item.type === "separator") {
      if (!previousWasSeparator) {
        trimmed.push(item);
      }
      previousWasSeparator = true;
      continue;
    }

    trimmed.push(item);
    previousWasSeparator = false;
  }

  while (trimmed.at(-1)?.type === "separator") {
    trimmed.pop();
  }

  return trimmed;
}
