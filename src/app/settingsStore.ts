import type { NativeBridgeService, NativeCacheService, NativeWindowGeometry } from "../services";
import { DEFAULT_APP_SETTINGS, type AppSettingsState, type AppSettingsStore } from "./settings";
import { isVialThemeName } from "./theme";

export const APP_SETTINGS_KEYS = {
  size: "size",
  pos: "pos",
  maximized: "maximized",
  theme: "theme",
  keymap: "keymap"
} as const;

export interface NativeAppSettingsStoreOptions {
  readonly cache?: NativeCacheService;
  readonly native?: NativeBridgeService;
  readonly keys?: Partial<typeof APP_SETTINGS_KEYS>;
}

type SettingsKeyName = keyof typeof APP_SETTINGS_KEYS;
type SettingsKeyMap = Record<SettingsKeyName, string>;

export function createMemoryAppSettingsStore(initialSettings: AppSettingsState = DEFAULT_APP_SETTINGS): AppSettingsStore {
  let current = cloneSettings(initialSettings);

  return {
    async load() {
      return cloneSettings(current);
    },
    async save(settings) {
      current = normalizeSettings(settings);
    },
    async patch(patch) {
      current = normalizeSettings(mergeSettings(current, patch));
      return cloneSettings(current);
    }
  };
}

export function createNativeAppSettingsStore(options: NativeAppSettingsStoreOptions): AppSettingsStore {
  const cache = options.cache ?? options.native?.cache;
  if (cache === undefined) {
    throw new Error("createNativeAppSettingsStore requires a native bridge or cache service");
  }

  const keys: SettingsKeyMap = { ...APP_SETTINGS_KEYS, ...options.keys };

  return {
    async load() {
      const [size, pos, maximized, theme, keymap] = await Promise.all([
        cache.getText(keys.size),
        cache.getText(keys.pos),
        cache.getText(keys.maximized),
        cache.getText(keys.theme),
        cache.getText(keys.keymap)
      ]);

      const windowGeometry = parseWindowGeometry(size, pos, maximized);
      return normalizeSettings({
        ...(windowGeometry === undefined ? {} : { windowGeometry }),
        theme: parseTheme(theme),
        keymapOverride: parseKeymap(keymap)
      });
    },
    async save(settings) {
      await writeSettings(cache, keys, normalizeSettings(settings));
    },
    async patch(patch) {
      const next = normalizeSettings(mergeSettings(await this.load(), patch));
      await writeSettings(cache, keys, next);
      return next;
    }
  };
}

function normalizeSettings(settings: AppSettingsState): AppSettingsState {
  const normalized = {
    theme: isVialThemeName(settings.theme) ? settings.theme : DEFAULT_APP_SETTINGS.theme,
    keymapOverride: settings.keymapOverride.trim() || DEFAULT_APP_SETTINGS.keymapOverride
  };

  if (settings.windowGeometry === undefined) {
    return normalized;
  }

  return {
    ...normalized,
    windowGeometry: cloneGeometry(settings.windowGeometry)
  };
}

function mergeSettings(current: AppSettingsState, patch: Partial<AppSettingsState>): AppSettingsState {
  const next: AppSettingsState = { ...current, ...patch };
  if (Object.hasOwn(patch, "windowGeometry")) {
    return patch.windowGeometry === undefined ? withoutGeometry(next) : next;
  }
  return next;
}

function withoutGeometry(settings: AppSettingsState): AppSettingsState {
  return {
    theme: settings.theme,
    keymapOverride: settings.keymapOverride
  };
}

function cloneSettings(settings: AppSettingsState): AppSettingsState {
  return settings.windowGeometry === undefined
    ? { theme: settings.theme, keymapOverride: settings.keymapOverride }
    : {
        theme: settings.theme,
        keymapOverride: settings.keymapOverride,
        windowGeometry: cloneGeometry(settings.windowGeometry)
      };
}

function cloneGeometry(geometry: NativeWindowGeometry): NativeWindowGeometry {
  return {
    ...(geometry.x === undefined ? {} : { x: geometry.x }),
    ...(geometry.y === undefined ? {} : { y: geometry.y }),
    width: geometry.width,
    height: geometry.height,
    maximized: geometry.maximized
  };
}

function parseTheme(value: string | undefined): AppSettingsState["theme"] {
  return value !== undefined && isVialThemeName(value) ? value : DEFAULT_APP_SETTINGS.theme;
}

function parseKeymap(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed.length === 0 ? DEFAULT_APP_SETTINGS.keymapOverride : trimmed;
}

function parseWindowGeometry(
  sizeValue: string | undefined,
  posValue: string | undefined,
  maximizedValue: string | undefined
): NativeWindowGeometry | undefined {
  const size = parseNumberPair(sizeValue);
  if (size === undefined) {
    return undefined;
  }

  const pos = parseNumberPair(posValue);
  return {
    ...(pos === undefined ? {} : { x: pos[0], y: pos[1] }),
    width: size[0],
    height: size[1],
    maximized: parseBoolean(maximizedValue)
  };
}

function parseNumberPair(value: string | undefined): readonly [number, number] | undefined {
  if (value === undefined) {
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return undefined;
  }

  if (!Array.isArray(parsed) || parsed.length !== 2) {
    return undefined;
  }

  const [first, second] = parsed;
  if (typeof first !== "number" || typeof second !== "number" || !Number.isFinite(first) || !Number.isFinite(second)) {
    return undefined;
  }

  return [first, second];
}

function parseBoolean(value: string | undefined): boolean {
  return value === "true";
}

async function writeSettings(cache: NativeCacheService, keys: SettingsKeyMap, settings: AppSettingsState): Promise<void> {
  await Promise.all([
    cache.setText(keys.theme, settings.theme),
    cache.setText(keys.keymap, settings.keymapOverride),
    writeWindowGeometry(cache, keys, settings.windowGeometry)
  ]);
}

async function writeWindowGeometry(
  cache: NativeCacheService,
  keys: SettingsKeyMap,
  geometry: NativeWindowGeometry | undefined
): Promise<void> {
  if (geometry === undefined) {
    await Promise.all([cache.delete(keys.size), cache.delete(keys.pos), cache.delete(keys.maximized)]);
    return;
  }

  await Promise.all([
    cache.setText(keys.size, JSON.stringify([geometry.width, geometry.height])),
    geometry.x === undefined || geometry.y === undefined
      ? cache.delete(keys.pos)
      : cache.setText(keys.pos, JSON.stringify([geometry.x, geometry.y])),
    cache.setText(keys.maximized, String(geometry.maximized))
  ]);
}
