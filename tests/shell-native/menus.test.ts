import { describe, expect, it } from "vitest";
import {
  LEGACY_KEYBOARD_LAYOUT_NAMES,
  createAppMenuModel,
  getVisibleMenuModel,
  type MenuAction,
  type MenuDefinition
} from "../../src/app/menus";
import { VIAL_THEME_NAMES } from "../../src/app/theme";

function menuById(menus: readonly MenuDefinition[], id: MenuDefinition["id"]): MenuDefinition {
  const menu = menus.find((candidate) => candidate.id === id);
  expect(menu).toBeDefined();
  return menu!;
}

function actions(menu: MenuDefinition): MenuAction[] {
  return menu.items.filter((item): item is MenuAction => item.type === "action");
}

describe("app menu contracts", () => {
  it("models File actions, order, shortcuts, and desktop-only metadata", () => {
    const file = menuById(createAppMenuModel({ platform: "desktop" }), "file");
    const fileActions = actions(file);

    expect(file.label).toBe("File");
    expect(fileActions.map((item) => item.id)).toEqual([
      "file.load-layout",
      "file.save-layout",
      "file.sideload-via-json",
      "file.download-via-definitions",
      "file.load-dummy-json",
      "file.exit"
    ]);
    expect(fileActions.map((item) => [item.label, item.shortcut])).toEqual([
      ["Load saved layout...", "Ctrl+O"],
      ["Save current layout...", "Ctrl+S"],
      ["Sideload VIA JSON...", undefined],
      ["Download VIA definitions", undefined],
      ["Load dummy JSON...", undefined],
      ["Exit", "Ctrl+Q"]
    ]);
    expect(fileActions.map((item) => item.command)).toEqual(fileActions.map((item) => item.id));
    expect(fileActions.slice(2).every((item) => item.visibleOn.join(",") === "desktop")).toBe(true);
  });

  it("preserves web platform visibility differences from main_window.py", () => {
    const visibleMenus = getVisibleMenuModel(
      createAppMenuModel({ platform: "web", hasVialKeyboard: true, keyboardTitle: "Test Keyboard" })
    );

    expect(visibleMenus.map((menu) => menu.id)).toEqual(["file", "keyboard-layout", "security", "about"]);
    expect(actions(menuById(visibleMenus, "file")).map((item) => item.id)).toEqual([
      "file.load-layout",
      "file.save-layout"
    ]);
    expect(visibleMenus.some((menu) => menu.id === "theme")).toBe(false);
  });

  it("models Security actions and hides them until a Vial keyboard is selected", () => {
    const withoutKeyboard = createAppMenuModel({ hasVialKeyboard: false });
    const withKeyboard = createAppMenuModel({ hasVialKeyboard: true });
    const security = menuById(withKeyboard, "security");

    expect(menuById(withoutKeyboard, "security").visible).toBe(false);
    expect(security.requiresVialKeyboard).toBe(true);
    expect(actions(security).map((item) => [item.id, item.shortcut, item.requiresVialKeyboard])).toEqual([
      ["security.unlock", "Ctrl+U", true],
      ["security.lock", "Ctrl+L", true],
      ["security.reboot-bootloader", "Ctrl+B", true]
    ]);
  });

  it("models keyboard layout actions as one checkable group", () => {
    const layout = menuById(createAppMenuModel({ selectedKeymap: "German (QWERTZ)" }), "keyboard-layout");
    const layoutActions = actions(layout);

    expect(layoutActions.map((item) => item.label)).toEqual([...LEGACY_KEYBOARD_LAYOUT_NAMES]);
    expect(layoutActions[0]).toMatchObject({ id: "keyboard-layout.QWERTY", label: "QWERTY", checkable: true });
    expect(layoutActions.find((item) => item.label === "German (QWERTZ)")?.checked).toBe(true);
    expect(layoutActions.filter((item) => item.checked).map((item) => item.label)).toEqual(["German (QWERTZ)"]);
  });

  it("models desktop theme actions as one checkable group", () => {
    const theme = menuById(createAppMenuModel({ selectedTheme: "Nord" }), "theme");
    const themeActions = actions(theme);

    expect(theme.visibleOn).toEqual(["desktop"]);
    expect(themeActions.map((item) => item.label)).toEqual([...VIAL_THEME_NAMES]);
    expect(themeActions.every((item) => item.checkable && item.visibleOn.join(",") === "desktop")).toBe(true);
    expect(themeActions.filter((item) => item.checked).map((item) => item.label)).toEqual(["Nord"]);
  });

  it("models About actions with dynamic keyboard visibility", () => {
    const withoutKeyboard = menuById(createAppMenuModel({ hasVialKeyboard: false }), "about");
    const withKeyboard = menuById(
      createAppMenuModel({ hasVialKeyboard: true, keyboardTitle: "Vial Testing Ltd Test Keyboard" }),
      "about"
    );

    expect(actions(withoutKeyboard).map((item) => [item.id, item.visible])).toEqual([
      ["about.keyboard", false],
      ["about.vial", true]
    ]);
    expect(actions(withKeyboard).map((item) => [item.id, item.label, item.visible])).toEqual([
      ["about.keyboard", "About Vial Testing Ltd Test Keyboard...", true],
      ["about.vial", "About Vial...", true]
    ]);
  });
});
