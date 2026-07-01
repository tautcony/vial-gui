import { describe, expect, it } from "vitest";

import {
  createNativeLayoutFileService,
  deleteCachedViaDefinitions,
  getCachedViaDefinitions,
  loadDummyJsonFile,
  loadViaJsonFile,
  loadVilLayoutFile,
  saveVilLayoutFile,
  setCachedViaDefinitions,
  VIA_DEFINITIONS_CACHE_KEY,
  VIA_JSON_FILE_FILTER,
  VIAL_LAYOUT_FILE_FILTER,
  type VilLayoutPayload,
} from "../src/features/keymap";
import { createFakeNativeBridge } from "../src/test/nativeBridge";

function payload(): VilLayoutPayload {
  return {
    version: 1,
    layout: [["0,0"]],
    keymap: [[[4]]],
    encoder_layout: [[[5, 6]]],
    layout_options: 3,
  };
}

describe("native keymap layout file helpers", () => {
  it("loads and saves .vil layouts through the native file dialogs", async () => {
    const bridge = createFakeNativeBridge({
      openFileResult: { paths: ["layout.vil"] },
      saveFileResult: "saved-layout.vil",
    });
    await bridge.files.writeText("layout.vil", JSON.stringify(payload()));

    await expect(loadVilLayoutFile(bridge)).resolves.toEqual(payload());
    await expect(saveVilLayoutFile(bridge, payload())).resolves.toBe("saved-layout.vil");

    expect(bridge.openedFiles).toEqual([
      {
        title: "Load saved layout",
        allowMultiple: false,
        filters: [VIAL_LAYOUT_FILE_FILTER],
      },
    ]);
    expect(bridge.savedFiles).toEqual([
      {
        title: "Save current layout",
        defaultPath: "layout.vil",
        filters: [VIAL_LAYOUT_FILE_FILTER],
      },
    ]);
    expect(bridge.textFiles.get("saved-layout.vil")).toBe(JSON.stringify(payload()));
  });

  it("loads VIA JSON and dummy JSON through the shared JSON dialog contract", async () => {
    const bridge = createFakeNativeBridge({
      openFileResults: [{ paths: ["via.json"] }, { paths: ["dummy.json"] }],
    });
    await bridge.files.writeText("via.json", "{\"kind\":\"via\"}");
    await bridge.files.writeText("dummy.json", "{\"kind\":\"dummy\"}");

    await expect(loadViaJsonFile(bridge)).resolves.toBe("{\"kind\":\"via\"}");
    await expect(loadDummyJsonFile(bridge)).resolves.toBe("{\"kind\":\"dummy\"}");

    expect(bridge.openedFiles.map((dialog) => ({ title: dialog.title, filters: dialog.filters }))).toEqual([
      { title: "Sideload VIA JSON", filters: [VIA_JSON_FILE_FILTER] },
      { title: "Load dummy JSON", filters: [VIA_JSON_FILE_FILTER] },
    ]);
  });

  it("reads, writes, deletes, and clears VIA definitions cache entries", async () => {
    const bridge = createFakeNativeBridge();

    await expect(getCachedViaDefinitions(bridge.cache)).resolves.toBeUndefined();
    await setCachedViaDefinitions(bridge.cache, "{\"boards\":[]}");
    await expect(getCachedViaDefinitions(bridge.cache)).resolves.toBe("{\"boards\":[]}");
    expect(bridge.textCache.get(VIA_DEFINITIONS_CACHE_KEY)).toBe("{\"boards\":[]}");

    await deleteCachedViaDefinitions(bridge.cache);
    await expect(getCachedViaDefinitions(bridge.cache)).resolves.toBeUndefined();

    await bridge.cache.setText(VIA_DEFINITIONS_CACHE_KEY, "{\"boards\":[1]}");
    await bridge.cache.setBinary("macro", Uint8Array.of(1, 2));
    await bridge.cache.clear();

    expect(bridge.textCache.size).toBe(0);
    expect(bridge.binaryCache.size).toBe(0);
  });

  it("exposes a thin native layout file service wrapper", async () => {
    const bridge = createFakeNativeBridge({
      openFileResults: [{ paths: ["layout.vil"] }, undefined, undefined],
      saveFileResult: "layout-out.vil",
    });
    await bridge.files.writeText("layout.vil", JSON.stringify(payload()));
    const service = createNativeLayoutFileService(bridge);

    await expect(service.loadLayout()).resolves.toEqual(payload());
    await expect(service.saveLayout(payload())).resolves.toBe("layout-out.vil");
    await expect(service.loadViaJson()).resolves.toBeUndefined();
    await expect(service.loadDummyJson()).resolves.toBeUndefined();
    await expect(service.getCachedViaDefinitions()).resolves.toBeUndefined();
    await service.setCachedViaDefinitions("cached");
    await expect(service.getCachedViaDefinitions()).resolves.toBe("cached");
    await service.deleteCachedViaDefinitions();
    await service.clearCache();
  });
});
