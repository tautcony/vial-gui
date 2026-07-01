import { describe, expect, it } from "vitest";
import {
  APP_SETTINGS_KEYS,
  createMemoryAppSettingsStore,
  createNativeAppSettingsStore
} from "../../src/app/settingsStore";
import { createFakeNativeBridge } from "../../src/test/nativeBridge";

describe("app settings stores", () => {
  it("loads PyQt-compatible defaults from empty native cache", async () => {
    const bridge = createFakeNativeBridge();
    const store = createNativeAppSettingsStore({ native: bridge });

    await expect(store.load()).resolves.toEqual({
      theme: "Dark",
      keymapOverride: "QWERTY"
    });
  });

  it("persists window geometry, theme, and keymap using PyQt setting names", async () => {
    const bridge = createFakeNativeBridge();
    const store = createNativeAppSettingsStore({ native: bridge });

    await store.save({
      windowGeometry: { x: 10, y: 20, width: 900, height: 700, maximized: true },
      theme: "Nord",
      keymapOverride: "German"
    });

    expect(bridge.textCache.get(APP_SETTINGS_KEYS.size)).toBe("[900,700]");
    expect(bridge.textCache.get(APP_SETTINGS_KEYS.pos)).toBe("[10,20]");
    expect(bridge.textCache.get(APP_SETTINGS_KEYS.maximized)).toBe("true");
    expect(bridge.textCache.get(APP_SETTINGS_KEYS.theme)).toBe("Nord");
    expect(bridge.textCache.get(APP_SETTINGS_KEYS.keymap)).toBe("German");
    await expect(store.load()).resolves.toEqual({
      windowGeometry: { x: 10, y: 20, width: 900, height: 700, maximized: true },
      theme: "Nord",
      keymapOverride: "German"
    });
  });

  it("patches native settings without losing existing values", async () => {
    const bridge = createFakeNativeBridge();
    const store = createNativeAppSettingsStore({ native: bridge });

    await store.save({
      windowGeometry: { width: 800, height: 600, maximized: false },
      theme: "Dark",
      keymapOverride: "QWERTY"
    });

    await expect(store.patch({ theme: "Dracula" })).resolves.toEqual({
      windowGeometry: { width: 800, height: 600, maximized: false },
      theme: "Dracula",
      keymapOverride: "QWERTY"
    });
    expect(bridge.textCache.get(APP_SETTINGS_KEYS.size)).toBe("[800,600]");
  });

  it("can clear native window geometry while keeping theme and keymap", async () => {
    const bridge = createFakeNativeBridge();
    const store = createNativeAppSettingsStore({ native: bridge });

    await store.save({
      windowGeometry: { x: 1, y: 2, width: 300, height: 200, maximized: false },
      theme: "Light",
      keymapOverride: "Colemak"
    });
    await store.save({
      theme: "Light",
      keymapOverride: "Colemak"
    });

    expect(bridge.textCache.has(APP_SETTINGS_KEYS.size)).toBe(false);
    expect(bridge.textCache.has(APP_SETTINGS_KEYS.pos)).toBe(false);
    expect(bridge.textCache.has(APP_SETTINGS_KEYS.maximized)).toBe(false);
  });

  it("falls back from invalid cached values", async () => {
    const bridge = createFakeNativeBridge();
    bridge.textCache.set(APP_SETTINGS_KEYS.size, "not-json");
    bridge.textCache.set(APP_SETTINGS_KEYS.theme, "Missing Theme");
    bridge.textCache.set(APP_SETTINGS_KEYS.keymap, "   ");

    await expect(createNativeAppSettingsStore({ native: bridge }).load()).resolves.toEqual({
      theme: "Dark",
      keymapOverride: "QWERTY"
    });
  });

  it("keeps memory store state isolated from callers", async () => {
    const store = createMemoryAppSettingsStore();
    const next = await store.patch({
      windowGeometry: { x: 10, y: 20, width: 900, height: 700, maximized: false }
    });

    (next.windowGeometry as { width: number }).width = 1;

    await expect(store.load()).resolves.toEqual({
      windowGeometry: { x: 10, y: 20, width: 900, height: 700, maximized: false },
      theme: "Dark",
      keymapOverride: "QWERTY"
    });
  });
});
