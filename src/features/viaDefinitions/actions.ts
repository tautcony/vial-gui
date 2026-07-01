import type { NativeBridgeService, NativeDownloadResult } from "../../services";
import {
  VIA_DEFINITIONS_CACHE_KEY,
  VIA_DEFINITIONS_DOWNLOAD_URL,
  getCachedViaDefinitions,
  setCachedViaDefinitions
} from "../keymap";
export const VIA_DEFINITIONS_DESTINATION_PATH = VIA_DEFINITIONS_CACHE_KEY;
export { VIA_DEFINITIONS_CACHE_KEY, VIA_DEFINITIONS_DOWNLOAD_URL };

export async function loadCachedViaDefinitions(
  native: Pick<NativeBridgeService, "cache">
): Promise<unknown | undefined> {
  const cached = await getCachedViaDefinitions(native.cache);
  if (cached === undefined) {
    return undefined;
  }

  try {
    return JSON.parse(cached);
  } catch {
    return undefined;
  }
}

export async function loadViaDefinitions(
  native: Pick<NativeBridgeService, "cache" | "downloads" | "files">
): Promise<{ readonly source: "cache" | "download"; readonly data: unknown }> {
  const cached = await loadCachedViaDefinitions(native);
  if (cached !== undefined) {
    return { source: "cache", data: cached };
  }

  return {
    source: "download",
    data: await downloadViaDefinitions(native)
  };
}

export async function downloadViaDefinitions(
  native: Pick<NativeBridgeService, "cache" | "downloads" | "files">
): Promise<unknown> {
  const download = await native.downloads.download({
    url: VIA_DEFINITIONS_DOWNLOAD_URL,
    cacheKey: VIA_DEFINITIONS_CACHE_KEY,
    destinationPath: VIA_DEFINITIONS_DESTINATION_PATH
  });

  const text = await readDownloadedText(native, download);
  const parsed = JSON.parse(text);

  await setCachedViaDefinitions(native.cache, text);
  await native.files.writeText(download.path, text);

  return parsed;
}

async function readDownloadedText(
  native: Pick<NativeBridgeService, "files">,
  download: NativeDownloadResult
): Promise<string> {
  return native.files.readText(download.path);
}
