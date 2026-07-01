// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AppShell } from "../../src/app/AppShell";
import { createEditorRegistryState } from "../../src/app/editors";
import {
  LEGACY_KEYBOARD_LAYOUT_NAMES,
  createAppMenuModel,
  getVisibleMenuModel,
  type MenuAction,
  type MenuDefinition
} from "../../src/app/menus";
import { VIAL_THEME_NAMES } from "../../src/app/theme";
import { AboutKeyboard, loadAboutKeyboardInfo } from "../../src/features/about";
import { SecurityActions } from "../../src/features/security";
import {
  VIA_DEFINITIONS_CACHE_KEY,
  VIA_DEFINITIONS_DESTINATION_PATH,
  VIA_DEFINITIONS_DOWNLOAD_URL,
  loadViaDefinitions
} from "../../src/features/viaDefinitions";
import { createFakeAppServiceBundle, createFakeAppServiceProvider } from "../../src/test";

function menuById(menus: readonly MenuDefinition[], id: MenuDefinition["id"]): MenuDefinition {
  const menu = menus.find((candidate) => candidate.id === id);
  expect(menu).toBeDefined();
  return menu!;
}

function actions(menu: MenuDefinition): MenuAction[] {
  return menu.items.filter((item): item is MenuAction => item.type === "action");
}

function actionById(menu: MenuDefinition, id: MenuAction["id"]): MenuAction {
  const action = actions(menu).find((candidate) => candidate.id === id);
  expect(action).toBeDefined();
  return action!;
}

describe("main_window.py menu and shell user flows", () => {
  afterEach(() => {
    cleanup();
  });

  it("keeps File action order, shortcuts, and desktop vs web visibility", () => {
    const desktopMenus = getVisibleMenuModel(createAppMenuModel({ platform: "desktop" }));
    const desktopFileActions = actions(menuById(desktopMenus, "file"));

    expect(desktopFileActions.map((action) => [action.id, action.label, action.shortcut])).toEqual([
      ["file.load-layout", "Load saved layout...", "Ctrl+O"],
      ["file.save-layout", "Save current layout...", "Ctrl+S"],
      ["file.sideload-via-json", "Sideload VIA JSON...", undefined],
      ["file.download-via-definitions", "Download VIA definitions", undefined],
      ["file.load-dummy-json", "Load dummy JSON...", undefined],
      ["file.exit", "Exit", "Ctrl+Q"]
    ]);
    expect(actionById(menuById(desktopMenus, "file"), "file.download-via-definitions").command).toBe(
      "file.download-via-definitions"
    );
    expect(desktopFileActions.slice(2).every((action) => action.visibleOn.join(",") === "desktop")).toBe(true);

    const webMenus = getVisibleMenuModel(createAppMenuModel({ platform: "web" }));
    expect(webMenus.map((menu) => menu.id)).toEqual(["file", "keyboard-layout", "about"]);
    expect(actions(menuById(webMenus, "file")).map((action) => action.id)).toEqual([
      "file.load-layout",
      "file.save-layout"
    ]);
  });

  it("keeps Keyboard layout names and exactly one checked keymap", () => {
    const layoutActions = actions(
      menuById(createAppMenuModel({ selectedKeymap: "German (QWERTZ)" }), "keyboard-layout")
    );

    expect(layoutActions.map((action) => action.label)).toEqual([...LEGACY_KEYBOARD_LAYOUT_NAMES]);
    expect(layoutActions.every((action) => action.checkable === true)).toBe(true);
    expect(layoutActions.filter((action) => action.checked).map((action) => action.label)).toEqual([
      "German (QWERTZ)"
    ]);
  });

  it("keeps Theme names and action metadata used by the restart-warning flow", () => {
    const desktopTheme = menuById(createAppMenuModel({ selectedTheme: "Dracula" }), "theme");
    const themeActions = actions(desktopTheme);

    expect(desktopTheme.visibleOn).toEqual(["desktop"]);
    expect(themeActions.map((action) => action.label)).toEqual([...VIAL_THEME_NAMES]);
    expect(themeActions.map((action) => action.id)).toEqual(VIAL_THEME_NAMES.map((name) => `theme.${name}`));
    expect(themeActions.every((action) => action.checkable === true && action.visibleOn.join(",") === "desktop")).toBe(
      true
    );
    expect(themeActions.filter((action) => action.checked).map((action) => action.label)).toEqual(["Dracula"]);
    expect(getVisibleMenuModel(createAppMenuModel({ platform: "web" })).some((menu) => menu.id === "theme")).toBe(
      false
    );
  });

  it("shows About Keyboard and Security actions only for selected Vial keyboards", async () => {
    const bundle = createFakeAppServiceBundle();
    const device = (await bundle.hid.enumerate())[0];
    if (device === undefined) {
      throw new Error("fake HID bundle must expose one Vial keyboard");
    }

    const keyboardTitle = `${device.manufacturerName} ${device.productName}`;
    const visibleMenus = getVisibleMenuModel(createAppMenuModel({ hasVialKeyboard: true, keyboardTitle }));

    expect(actionById(menuById(visibleMenus, "about"), "about.keyboard")).toMatchObject({
      label: "About Vial Testing Ltd Test Keyboard...",
      visible: true,
      requiresVialKeyboard: true
    });
    expect(actions(menuById(visibleMenus, "security")).map((action) => [action.label, action.shortcut])).toEqual([
      ["Unlock", "Ctrl+U"],
      ["Lock", "Ctrl+L"],
      ["Reboot to bootloader", "Ctrl+B"]
    ]);

    const aboutInfo = await loadAboutKeyboardInfo(bundle.services);
    render(
      <>
        <AboutKeyboard info={aboutInfo} />
        <SecurityActions services={bundle.services} device={device} />
      </>
    );

    expect(screen.getByRole("heading", { name: "About Vial Testing Ltd Test Keyboard" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Security actions" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unlock" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Lock" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Reboot to bootloader" })).toBeVisible();
  });

  it("loads VIA definitions from cache first and falls back to download on invalid cache", async () => {
    const bundle = createFakeAppServiceBundle({
      nativeOptions: {
        downloadResult: JSON.stringify({ definitions: { cached: { name: "Cached Keyboard" } } })
      }
    });

    await bundle.native.cache.setText(VIA_DEFINITIONS_CACHE_KEY, JSON.stringify({ definitions: { cached: true } }));
    await expect(loadViaDefinitions(bundle.native)).resolves.toMatchObject({
      source: "cache",
      data: { definitions: { cached: true } }
    });

    await bundle.native.cache.setText(VIA_DEFINITIONS_CACHE_KEY, "not-json");
    await expect(loadViaDefinitions(bundle.native)).resolves.toMatchObject({
      source: "download",
      data: { definitions: { cached: { name: "Cached Keyboard" } } }
    });
    expect(bundle.native.downloadsRequested).toEqual([
      {
        url: VIA_DEFINITIONS_DOWNLOAD_URL,
        cacheKey: VIA_DEFINITIONS_CACHE_KEY,
        destinationPath: VIA_DEFINITIONS_DESTINATION_PATH
      }
    ]);
    expect(await bundle.native.cache.getText(VIA_DEFINITIONS_CACHE_KEY)).toBe(
      JSON.stringify({ definitions: { cached: { name: "Cached Keyboard" } } })
    );
  });

  it("reflects selected device state in AppShell title, selector, and visible tabs", async () => {
    const bundle = createFakeAppServiceProvider();
    const editors = createEditorRegistryState([
      { id: "keymap", label: "Keymap", visible: true, valid: true, dirty: false },
      { id: "layout", label: "Layout", visible: true, valid: false, dirty: false },
      { id: "macros", label: "Macros", visible: false, valid: true, dirty: false },
      { id: "firmware-updater", label: "Firmware updater", visible: true, valid: true, dirty: false }
    ]);

    render(<AppShell serviceProvider={bundle.provider} editors={editors} />);

    expect(await screen.findByRole("heading", { name: "Vial Testing Ltd Test Keyboard" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Keyboard" })).toHaveDisplayValue("Vial Testing Ltd Test Keyboard");

    const tabs = screen.getByRole("tablist", { name: "Keyboard editors" });
    expect(within(tabs).getByRole("tab", { name: "Keymap" })).toBeVisible();
    expect(within(tabs).getByRole("tab", { name: "Firmware updater" })).toBeVisible();
    expect(within(tabs).queryByRole("tab", { name: "Layout" })).not.toBeInTheDocument();
    expect(within(tabs).queryByRole("tab", { name: "Macros" })).not.toBeInTheDocument();
  });
});
