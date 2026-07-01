import { describe, expect, expectTypeOf, it } from "vitest";
import {
  DEFAULT_EDITOR_DEFINITIONS,
  createEditorRegistryState,
  type EditorId
} from "../../src/app/editors";
import { DEFAULT_APP_SETTINGS, type AppSettingsState } from "../../src/app/settings";
import { createInitialAppState } from "../../src/app/state";
import { VIAL_THEME_NAMES, isVialThemeName } from "../../src/app/theme";
import { DEFAULT_DEVICE_STATE, formatDeviceTitle, type DeviceState } from "../../src/features/device/state";
import type {
  DesktopNativeBridgeService,
  FirmwareFlashProgress,
  FirmwareFlashRequest,
  HidDeviceMetadata,
  HidService,
  MacroRecorderEvent,
  NativeBridgeService
} from "../../src/services";
import type { MacroRecorderStartOptions } from "../../src/services/native";
import { FAKE_HID_METADATA, FakeHidService, VirtualKeyboard } from "../../src/test/fakes";
import { createFakeNativeBridge } from "../../src/test/nativeBridge";
import {
  VIA_DEFINITIONS_CACHE_KEY,
  VIA_DEFINITIONS_DESTINATION_PATH,
  VIA_DEFINITIONS_DOWNLOAD_URL,
  downloadViaDefinitions,
  loadCachedViaDefinitions,
  loadViaDefinitions
} from "../../src/features/viaDefinitions";

describe("shell/native contracts", () => {
  it("defines shell state for devices, editors, settings, and security", () => {
    const app = createInitialAppState();

    expect(app.status).toBe("starting");
    expect(app.device).toEqual(DEFAULT_DEVICE_STATE);
    expect(app.device.security).toMatchObject({ locked: true, unlocking: false, unlockKeys: [] });
    expect(app.settings).toEqual(DEFAULT_APP_SETTINGS);
    expect(app.editors.activeEditorId).toBe("keymap");
    expect(app.editors.tabs.map((tab) => tab.id)).toContain("firmware-updater");
  });

  it("keeps editor registry ids aligned with main window tabs", () => {
    const editorIds = DEFAULT_EDITOR_DEFINITIONS.map((editor) => editor.id);

    expect(editorIds).toEqual([
      "keymap",
      "layout",
      "macros",
      "lighting",
      "tap-dance",
      "combos",
      "key-overrides",
      "alt-repeat-key",
      "qmk-settings",
      "matrix-tester",
      "firmware-updater"
    ]);
    expect(createEditorRegistryState([{ id: "layout", label: "Layout", visible: true, valid: true, dirty: false }]))
      .toMatchObject({ activeEditorId: "layout" });
    expectTypeOf<EditorId>().toEqualTypeOf<(typeof editorIds)[number]>();
  });

  it("models settings for window geometry, theme, and keymap override", () => {
    const settings = {
      windowGeometry: { x: 10, y: 20, width: 900, height: 700, maximized: false },
      theme: "Dark",
      keymapOverride: "QWERTY"
    } satisfies AppSettingsState;

    expect(settings.windowGeometry.width).toBe(900);
    expect(VIAL_THEME_NAMES).toContain("System");
    expect(isVialThemeName(settings.theme)).toBe(true);
  });

  it("formats selected device metadata for shell selectors", () => {
    const device = {
      path: "/magic/path/for/tests",
      vendorId: 0xdead,
      productId: 0xbeef,
      manufacturerName: "Vial Testing Ltd",
      productName: "Test Keyboard",
      transport: "fake",
      deviceKind: "keyboard",
      reportLength: 32,
      reportId: 0
    } as const;
    const state = {
      devices: [device],
      selectedPath: device.path,
      status: "ready",
      security: { locked: false, unlocking: false, unlockKeys: [] },
      keyboard: {
        manufacturerName: device.manufacturerName,
        productName: device.productName,
        path: device.path,
        vendorId: device.vendorId,
        productId: device.productId,
        title: formatDeviceTitle(device),
        features: {
          viaProtocol: 9,
          vialProtocol: 6,
          keyboardUid: 0xf00dfacedeadbeefn,
          layerCount: 4,
          macroCount: 8,
          macroBufferSize: 512,
          qmkSettingsEnabled: false,
          capsWord: true,
          layerLock: true
        }
      }
    } satisfies DeviceState;

    expect(formatDeviceTitle(device)).toBe("Vial Testing Ltd Test Keyboard");
    expect(state.keyboard.features.keyboardUid).toBe(0xf00dfacedeadbeefn);
  });

  it("models HID keyboard, bootloader, and dummy metadata with report options", async () => {
    const bootloader = {
      ...FAKE_HID_METADATA,
      path: "/bootloader",
      productName: "Bootloader",
      deviceKind: "bootloader"
    } satisfies HidDeviceMetadata;
    const dummy = {
      ...FAKE_HID_METADATA,
      path: "/dummy",
      productName: "Dummy Keyboard",
      deviceKind: "dummy"
    } satisfies HidDeviceMetadata;
    const hid = new FakeHidService(new VirtualKeyboard(), {
      ...FAKE_HID_METADATA,
      deviceKind: "keyboard",
      reportLength: 32,
      reportId: 0
    });
    const hidService: HidService = hid;
    const [keyboard] = await hidService.enumerate([{ usagePage: 0xff60, usage: 0x61 }]);

    expect(keyboard).toMatchObject({
      deviceKind: "keyboard",
      reportLength: 32,
      reportId: 0
    });
    expect([keyboard, bootloader, dummy].map((device) => device?.deviceKind)).toEqual([
      "keyboard",
      "bootloader",
      "dummy"
    ]);

    const connection = await hidService.open(FAKE_HID_METADATA, { exclusive: true, reportLength: 32, reportId: 0 });
    await connection.send(Uint8Array.of(0x01));
    await expect(connection.receive({ timeoutMs: 100, reportLength: 32, reportId: 0 })).resolves.toHaveLength(32);
    await connection.close();
    expect(connection.isOpen).toBe(false);
  });

  it("lets fake native bridge express device refresh lifecycle and download cache destinations", async () => {
    const native = createFakeNativeBridge();
    const events: unknown[] = [];
    const subscription = await native.devices.subscribe((event) => events.push(event), { pollingIntervalMs: 500 });

    await native.devices.refresh({ hardRefresh: true, lockBeforeRefresh: true });
    await native.downloads.download({
      url: "https://example.invalid/definitions.json",
      destinationPath: "cache/via/definitions.json",
      cacheKey: "via-definitions"
    });
    await subscription.unsubscribe();
    await native.devices.refresh();

    expect(native.deviceWatchOptions).toEqual([{ pollingIntervalMs: 500 }]);
    expect(native.deviceRefreshRequests).toEqual([{ hardRefresh: true, lockBeforeRefresh: true }, {}]);
    expect(events).toEqual([
      {
        reason: "hard-refresh",
        locked: true,
        hardRefresh: true,
        timestampMs: 0
      }
    ]);
    expect(native.downloadsRequested[0]).toMatchObject({
      url: "https://example.invalid/definitions.json",
      destinationPath: "cache/via/definitions.json",
      cacheKey: "via-definitions"
    });
  });

  it("treats valid VIA definitions cache as a cache hit and bad JSON as fallback", async () => {
    const native = createFakeNativeBridge();
    const payload = { definitions: { cached: { name: "Cached Keyboard" } } };

    await native.cache.setText(VIA_DEFINITIONS_CACHE_KEY, JSON.stringify(payload));
    await expect(loadCachedViaDefinitions(native)).resolves.toEqual(payload);

    await native.cache.setText(VIA_DEFINITIONS_CACHE_KEY, "{");
    await expect(loadCachedViaDefinitions(native)).resolves.toBeUndefined();
  });

  it("downloads VIA definitions into the Python-compatible cache file path", async () => {
    const payload = { definitions: { downloaded: { name: "Downloaded Keyboard" } } };
    const text = JSON.stringify(payload);
    const native = createFakeNativeBridge({
      downloadResult: text
    });

    await expect(downloadViaDefinitions(native)).resolves.toEqual(payload);
    expect(native.downloadsRequested).toEqual([
      {
        url: VIA_DEFINITIONS_DOWNLOAD_URL,
        cacheKey: VIA_DEFINITIONS_CACHE_KEY,
        destinationPath: VIA_DEFINITIONS_DESTINATION_PATH
      }
    ]);
    expect(await native.cache.getText(VIA_DEFINITIONS_CACHE_KEY)).toBe(text);
    expect(await native.files.readText(VIA_DEFINITIONS_DESTINATION_PATH)).toBe(text);
  });

  it("loads VIA definitions from cache first and only downloads after cache corruption", async () => {
    const payload = { definitions: { cached: { name: "Cached Keyboard" } } };
    const native = createFakeNativeBridge({
      downloadResult: JSON.stringify(payload)
    });

    await native.cache.setText(VIA_DEFINITIONS_CACHE_KEY, JSON.stringify(payload));
    await expect(loadViaDefinitions(native)).resolves.toEqual({
      source: "cache",
      data: payload
    });

    await native.cache.setText(VIA_DEFINITIONS_CACHE_KEY, "{");
    await expect(loadViaDefinitions(native)).resolves.toEqual({
      source: "download",
      data: payload
    });
  });

  it("extends native bridge with desktop lifecycle, firmware, recorder, and bootloader hooks", () => {
    expectTypeOf<DesktopNativeBridgeService>().toMatchTypeOf<NativeBridgeService>();
    expectTypeOf<DesktopNativeBridgeService["lifecycle"]["quit"]>().returns.toEqualTypeOf<Promise<void>>();
    expectTypeOf<DesktopNativeBridgeService["firmware"]["flashFirmware"]>().toMatchTypeOf<
      (request: FirmwareFlashRequest, onProgress?: (progress: FirmwareFlashProgress) => void) => Promise<unknown>
    >();
    expectTypeOf<DesktopNativeBridgeService["macroRecorder"]["start"]>().toMatchTypeOf<
      (listener: (event: MacroRecorderEvent) => void, options?: MacroRecorderStartOptions) => Promise<unknown>
    >();
    expectTypeOf<DesktopNativeBridgeService["bootloader"]["rebootToBootloader"]>().toEqualTypeOf<
      (devicePath: string) => Promise<void>
    >();
  });

  it("covers firmware retry/restore, macro recorder privilege, bootloader, and startup lifecycle fields", async () => {
    const native = createFakeNativeBridge();
    const progress: FirmwareFlashProgress[] = [];

    await expect(
      native.firmware.flashFirmware(
        {
          firmwarePath: "firmware.bin",
          devicePath: "/bootloader",
          bootloader: "dfu",
          retry: 1,
          restoreKeymapPath: "layout.json",
          restoreAfterFlash: true
        },
        (event) => progress.push(event)
      )
    ).resolves.toMatchObject({
      ok: true,
      restoreRequested: true,
      logs: ["Fake firmware flash complete"]
    });
    expect(progress).toEqual([
      expect.objectContaining({
        phase: "preparing",
        logLevel: "info",
        retry: 1
      }),
      expect.objectContaining({
        phase: "restoring",
        logLevel: "info",
        retry: 1
      })
    ]);

    const recorderEvents: MacroRecorderEvent[] = [];
    const session = await native.macroRecorder.start((event) => recorderEvents.push(event), {
      platform: "windows",
      requirePrivilege: true
    });
    expect(session).toMatchObject({ isRecording: true, platform: "windows", privileged: true });
    expect(recorderEvents[0]).toMatchObject({ type: "text", nativeCode: "FakeText", modifiers: [] });
    await session.stop();
    await native.bootloader.rebootToBootloader("/keyboard");
    await native.bootloader.rebootDevice("/bootloader");
    expect(native.bootloaderReboots).toEqual(["/keyboard"]);
    expect(native.deviceReboots).toEqual(["/bootloader"]);

    await expect(native.lifecycle.getAppInfo()).resolves.toMatchObject({
      nativeAvailable: true,
      startupStatus: "ready"
    });
  });
});
