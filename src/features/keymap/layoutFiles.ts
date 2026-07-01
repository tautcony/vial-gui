import type { NativeBridgeService, NativeCacheService, NativeFileDialogFilter } from "../../services";

export type VilLayoutMatrix = number[][][];
export type VilEncoderLayout = number[][][];

export interface VilLayoutPayload extends Record<string, unknown> {
  version: number;
  uid?: string | number;
  layout: unknown;
  keymap: VilLayoutMatrix;
  encoder_layout: VilEncoderLayout;
  layout_options: number;
}

export const VIAL_LAYOUT_FILE_FILTER: NativeFileDialogFilter = {
  name: "Vial layout",
  extensions: ["vil"],
};

export const VIA_JSON_FILE_FILTER: NativeFileDialogFilter = {
  name: "VIA layout JSON",
  extensions: ["json"],
};

export const VIA_DEFINITIONS_CACHE_KEY = "via_keyboards.json";

export const VIA_DEFINITIONS_DOWNLOAD_URL =
  "https://github.com/vial-kb/via-keymap-precompiled/raw/main/via_keyboard_stack.json";

export interface NativeLayoutFileService {
  loadLayout(): Promise<VilLayoutPayload | undefined>;
  saveLayout(payload: VilLayoutPayload): Promise<string | undefined>;
  loadViaJson(): Promise<string | undefined>;
  loadDummyJson(): Promise<string | undefined>;
  getCachedViaDefinitions(): Promise<string | undefined>;
  setCachedViaDefinitions(data: string): Promise<void>;
  deleteCachedViaDefinitions(): Promise<void>;
  clearCache(): Promise<void>;
}

export function createNativeLayoutFileService(native: NativeBridgeService): NativeLayoutFileService {
  return {
    async loadLayout() {
      return loadVilLayoutFile(native);
    },
    async saveLayout(payload) {
      return saveVilLayoutFile(native, payload);
    },
    async loadViaJson() {
      return loadViaJsonFile(native);
    },
    async loadDummyJson() {
      return loadDummyJsonFile(native);
    },
    async getCachedViaDefinitions() {
      return getCachedViaDefinitions(native.cache);
    },
    async setCachedViaDefinitions(data) {
      await setCachedViaDefinitions(native.cache, data);
    },
    async deleteCachedViaDefinitions() {
      await deleteCachedViaDefinitions(native.cache);
    },
    async clearCache() {
      await native.cache.clear();
    },
  };
}

export async function loadVilLayoutFile(native: NativeBridgeService): Promise<VilLayoutPayload | undefined> {
  const path = await openSingleFile(native, {
    title: "Load saved layout",
    filters: [VIAL_LAYOUT_FILE_FILTER],
  });
  if (path === undefined) {
    return undefined;
  }

  return parseVilLayoutPayload(await native.files.readText(path));
}

export async function saveVilLayoutFile(
  native: NativeBridgeService,
  payload: VilLayoutPayload,
): Promise<string | undefined> {
  const path = await native.dialogs.saveFile({
    title: "Save current layout",
    defaultPath: "layout.vil",
    filters: [VIAL_LAYOUT_FILE_FILTER],
  });
  if (path === undefined) {
    return undefined;
  }

  await native.files.writeText(path, serializeVilLayoutPayload(payload));
  return path;
}

export async function loadViaJsonFile(native: NativeBridgeService): Promise<string | undefined> {
  return loadJsonFile(native, "Sideload VIA JSON");
}

export async function loadDummyJsonFile(native: NativeBridgeService): Promise<string | undefined> {
  return loadJsonFile(native, "Load dummy JSON");
}

export async function getCachedViaDefinitions(cache: NativeCacheService): Promise<string | undefined> {
  return cache.getText(VIA_DEFINITIONS_CACHE_KEY);
}

export async function setCachedViaDefinitions(cache: NativeCacheService, data: string): Promise<void> {
  await cache.setText(VIA_DEFINITIONS_CACHE_KEY, data);
}

export async function deleteCachedViaDefinitions(cache: NativeCacheService): Promise<void> {
  await cache.delete(VIA_DEFINITIONS_CACHE_KEY);
}

export function serializeVilLayoutPayload(payload: VilLayoutPayload): string {
  return JSON.stringify(validateVilLayoutPayload(payload));
}

export function parseVilLayoutPayload(data: string | Uint8Array): VilLayoutPayload {
  const source = typeof data === "string" ? data : new TextDecoder("utf-8").decode(data);
  let parsed: unknown;

  try {
    parsed = JSON.parse(source);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid .vil JSON: ${message}`);
  }

  return validateVilLayoutPayload(parsed);
}

export function validateVilLayoutPayload(value: unknown): VilLayoutPayload {
  if (!isRecord(value)) {
    throw new Error("Invalid .vil payload: expected an object");
  }
  const version = value.version;
  const uid = value.uid;
  const layout = value.layout;
  const keymap = value.keymap;
  const encoderLayout = value.encoder_layout;
  const layoutOptions = value.layout_options;

  if (!isInteger(version)) {
    throw new Error("Invalid .vil payload: version must be an integer");
  }
  if (uid !== undefined && typeof uid !== "string" && typeof uid !== "number") {
    throw new Error("Invalid .vil payload: uid must be a string or number");
  }
  if (!("layout" in value)) {
    throw new Error("Invalid .vil payload: layout is required");
  }
  if (!isNumericCube(keymap)) {
    throw new Error("Invalid .vil payload: keymap must be a 3D numeric array");
  }
  if (!isNumericCube(encoderLayout)) {
    throw new Error("Invalid .vil payload: encoder_layout must be a 3D numeric array");
  }
  if (!isInteger(layoutOptions)) {
    throw new Error("Invalid .vil payload: layout_options must be an integer");
  }

  return {
    ...value,
    version,
    ...(uid !== undefined ? { uid } : {}),
    layout,
    keymap: cloneNumericCube(keymap),
    encoder_layout: cloneNumericCube(encoderLayout),
    layout_options: layoutOptions,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown): value is number {
  return Number.isInteger(value);
}

function isNumericCube(value: unknown): value is VilLayoutMatrix {
  return (
    Array.isArray(value) &&
    value.every(
      (layer) =>
        Array.isArray(layer) &&
        layer.every(
          (row) => Array.isArray(row) && row.every((item) => Number.isInteger(item)),
        ),
    )
  );
}

function cloneNumericCube(value: VilLayoutMatrix): number[][][] {
  return value.map((layer) => layer.map((row) => [...row]));
}

async function loadJsonFile(native: NativeBridgeService, title: string): Promise<string | undefined> {
  const path = await openSingleFile(native, {
    title,
    filters: [VIA_JSON_FILE_FILTER],
  });
  if (path === undefined) {
    return undefined;
  }

  return native.files.readText(path);
}

async function openSingleFile(
  native: NativeBridgeService,
  options: Parameters<NativeBridgeService["dialogs"]["openFile"]>[0],
): Promise<string | undefined> {
  const selection = await native.dialogs.openFile({
    allowMultiple: false,
    ...options,
  });

  return selection?.paths[0];
}
