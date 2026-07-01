import type { KeycodeInfo, KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";

export type KeycodePickerTabId =
  | "basic"
  | "iso-jis"
  | "layers"
  | "quantum"
  | "backlight"
  | "app-media-mouse"
  | "midi"
  | "tap-dance"
  | "user"
  | "macro";

export interface KeycodePickerTabDefinition {
  id: KeycodePickerTabId;
  name: string;
  matches: (info: KeycodeInfo) => boolean;
}

export type KeycodeFilterPredicate = (qmkId: string, info: KeycodeInfo) => boolean;

export interface KeycodePickerAlternative {
  qmkId: string;
  value: number;
}

export interface KeycodePickerItem {
  qmkId: string;
  value: number;
  label: string;
  tooltip?: string;
  info: KeycodeInfo;
  alternatives: readonly KeycodePickerAlternative[];
}

export interface KeycodePickerTab {
  id: KeycodePickerTabId;
  name: string;
  items: readonly KeycodePickerItem[];
}

export interface BuildKeycodePickerModelOptions {
  registry: KeycodeRegistry;
  display?: KeycodeDisplay;
  filter?: KeycodeFilterPredicate;
  tabs?: readonly KeycodePickerTabDefinition[];
}

export const keycodePickerTabs: readonly KeycodePickerTabDefinition[] = [
  {
    id: "basic",
    name: "Basic",
    matches: (info) =>
      info.qmkId === "KC_NO" ||
      info.qmkId === "KC_TRNS" ||
      /^KC_([A-Z]|[0-9]|F([1-9]|1[0-2])|ENTER|ESCAPE|BSPACE|TAB|SPACE|MINUS|EQUAL|LBRACKET|RBRACKET|BSLASH|SCOLON|QUOTE|GRAVE|COMMA|DOT|SLASH|CAPSLOCK|LCTRL|LSHIFT|LALT|LGUI|RCTRL|RSHIFT|RALT|RGUI)$/.test(
        info.qmkId
      ) ||
      info.masked === true,
  },
  {
    id: "iso-jis",
    name: "ISO/JIS",
    matches: (info) => /^KC_(NONUS_|NUHS|NUBS|ZKHK|RO|JYEN|HENK|MHEN|KANA)/.test(info.qmkId),
  },
  {
    id: "layers",
    name: "Layers",
    matches: (info) => /^(FN_|MO\(|DF\(|PDF\(|TG\(|TT\(|OSL\(|TO\(|LT\d*\(|QK_LAYER_LOCK)/.test(info.qmkId),
  },
  {
    id: "quantum",
    name: "Quantum",
    matches: (info) => /^QK_|^RESET$|^EE_CLR$|^CMB_/.test(info.qmkId),
  },
  {
    id: "backlight",
    name: "Backlight",
    matches: (info) => /^(BL_|RGB_|RGBLIGHT_|LED_)/.test(info.qmkId),
  },
  {
    id: "app-media-mouse",
    name: "App/Media/Mouse",
    matches: (info) => /^(KC_APPLICATION|KC_APP|KC_AUDIO_|KC_MEDIA_|KC_MS_|KC_WH_|KC_BTN_|KC_VOL|KC_MUTE|KC_MPLY|KC_MNXT|KC_MPRV|KC_MSTP)/.test(info.qmkId),
  },
  {
    id: "midi",
    name: "MIDI",
    matches: (info) => /^MI_/.test(info.qmkId),
  },
  {
    id: "tap-dance",
    name: "Tap Dance",
    matches: (info) => /^TD\(/.test(info.qmkId),
  },
  {
    id: "user",
    name: "User",
    matches: (info) => /^USER\d+$/.test(info.qmkId),
  },
  {
    id: "macro",
    name: "Macro",
    matches: (info) => /^M\d+$|^DYN_/.test(info.qmkId),
  },
];

function uniqueKeycodes(registry: KeycodeRegistry): KeycodeInfo[] {
  return [...new Set(registry.keycodesMap.values())];
}

function isAvailable(registry: KeycodeRegistry, qmkId: string): boolean {
  return registry.findByQmkId(qmkId) !== undefined && registry.deserialize(qmkId) !== 0;
}

function aliasesFor(info: KeycodeInfo): readonly string[] {
  return info.alias.filter((alias, index, aliases) => alias !== info.qmkId && aliases.indexOf(alias) === index);
}

export function buildKeycodePickerItem(
  registry: KeycodeRegistry,
  info: KeycodeInfo,
  display = new KeycodeDisplay(registry),
): KeycodePickerItem {
  const item: KeycodePickerItem = {
    qmkId: info.qmkId,
    value: registry.deserialize(info.qmkId),
    label: display.getLabel(info.qmkId),
    info,
    alternatives: aliasesFor(info).map((qmkId) => ({
      qmkId,
      value: registry.deserialize(qmkId),
    })),
  };
  const tooltip = registry.tooltip(info.qmkId);
  if (tooltip !== undefined) {
    return { ...item, tooltip };
  }
  return item;
}

export function buildKeycodePickerModel({
  registry,
  display = new KeycodeDisplay(registry),
  filter = () => true,
  tabs = keycodePickerTabs,
}: BuildKeycodePickerModelOptions): KeycodePickerTab[] {
  const keycodes = uniqueKeycodes(registry);

  return tabs
    .map((tab) => ({
      id: tab.id,
      name: tab.name,
      items: keycodes
        .filter((info) => tab.matches(info))
        .filter((info) => isAvailable(registry, info.qmkId))
        .filter((info) => filter(info.qmkId, info))
        .map((info) => buildKeycodePickerItem(registry, info, display)),
    }))
    .filter((tab) => tab.items.length > 0);
}
