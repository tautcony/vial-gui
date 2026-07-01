import { describe, expect, it } from "vitest";

import { VirtualKeyboard } from "../../src/test/fakes";
import { withFakeEditorFlowDriver } from "../../src/test/fakeEditorFlows";

describe("fake editor flow harness", () => {
  it("preserves key selection, key writes, mask inner edit, zoom, and layer redraw flow", async () => {
    const keyboard = new VirtualKeyboard();

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      expect(driver.activeKeyIndex).toBeUndefined();
      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0);

      driver.selectKey(0, 0);
      expect(driver.activeKeyIndex).toBe(0);
      expect(driver.allKeycodesPickerVisible).toBe(true);
      expect(driver.basicOnlyPickerVisible).toBe(false);

      await driver.chooseKey("KC_B");
      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x0005);
      expect(driver.activeKeyIndex).toBe(1);

      await driver.chooseKey("LCTL(kc)");
      expect(keyboard.keymap[0]?.[0]?.[1]).toBe(0x0100);
      expect(driver.activeKeyIndex).toBe(2);

      driver.selectKey(0, 1);
      expect(driver.activeMask).toBe(false);
      driver.selectMaskInner(0, 1);
      expect(driver.activeMask).toBe(true);
      expect(driver.allKeycodesPickerVisible).toBe(false);
      expect(driver.basicOnlyPickerVisible).toBe(true);

      await driver.chooseKey("KC_C");
      expect(keyboard.keymap[0]?.[0]?.[1]).toBe(0x0106);
      expect(driver.activeMask).toBe(false);
      expect(driver.activeKeyIndex).toBe(2);

      const initialScale = driver.scale;
      expect(driver.zoomIn()).toBeGreaterThan(initialScale);
      expect(driver.zoomOut()).toBeCloseTo(initialScale);
      expect(driver.zoomOut()).toBeLessThan(initialScale);

      driver.switchLayer(0);
      driver.selectKey(0, 0);
      await driver.chooseKey("KC_Z");
      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x001d);
      expect(keyboard.keymap[1]?.[0]?.[0]).toBe(0);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_Z");
      expect(driver.activeMask).toBe(false);
      expect(driver.layerButtons.slice(0, 2)).toEqual(["0", "1"]);

      driver.switchLayer(1);
      expect(driver.activeKeyIndex).toBeUndefined();
      expect(driver.activeMask).toBe(false);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_NO");

      driver.selectKey(0, 0);
      await driver.chooseKey("KC_Y");
      expect(keyboard.keymap[1]?.[0]?.[0]).toBe(0x001c);
      expect(keyboard.keymap[0]?.[0]?.[0]).toBe(0x001d);

      driver.switchLayer(0);
      expect(driver.renderedKeyText(0, 0)).toBe("KC_Z");
    });
  });

  it("preserves combo tuple editing including masked inner key changes", async () => {
    const keyboard = new VirtualKeyboard({
      combos: [
        [0, 0, 0, 0, 0],
        [4, 5, 6, 7, 8],
        [0, 0x0106, 0, 0, 0]
      ]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const first = driver.createComboEditor(0);
      const second = driver.createComboEditor(1);
      const third = driver.createComboEditor(2);

      expect(third.tabLabels).toEqual(["1", "2", "3"]);
      expect(await first.renderedLabels()).toEqual(["KC_NO", "KC_NO", "KC_NO", "KC_NO", "KC_NO"]);
      expect(await second.renderedLabels()).toEqual(["KC_A", "KC_B", "KC_C", "KC_D", "KC_E"]);
      expect(await third.renderedLabels()).toEqual(["KC_NO", "LCTL(KC_C)", "KC_NO", "KC_NO", "KC_NO"]);

      expect(third.trayKeycodesVisible).toBe(false);
      await third.selectSlot(0);
      expect(third.trayKeycodesVisible).toBe(true);
      await third.chooseKey("KC_A");
      expect(keyboard.combos[2]).toEqual([4, 0x0106, 0, 0, 0]);

      await third.selectSlot(4);
      await third.chooseKey("KC_B");
      expect(keyboard.combos[2]).toEqual([4, 0x0106, 0, 0, 5]);

      await third.selectSlot(3);
      await third.chooseKey("LSFT(kc)");
      expect(keyboard.combos[2]).toEqual([4, 0x0106, 0, 0x0200, 5]);
      await third.chooseMaskInner("KC_D");
      expect(keyboard.combos[2]).toEqual([4, 0x0106, 0, 0x0207, 5]);

      await third.selectSlot(1);
      await third.chooseKey("KC_E");
      expect(keyboard.combos[2]).toEqual([4, 8, 0, 0x0207, 5]);
      expect(await third.renderedLabels()).toEqual(["KC_A", "KC_E", "KC_NO", "LSFT(KC_D)", "KC_B"]);
    });
  });

  it("preserves tap dance immediate key writes plus pending timeout save and revert", async () => {
    const keyboard = new VirtualKeyboard({
      tapDance: [
        [0, 0, 0, 0, 200],
        [4, 5, 6, 7, 200],
        [0, 0x0106, 0, 0, 500]
      ]
    });

    await withFakeEditorFlowDriver({ keyboard }, async (driver) => {
      const first = driver.createTapDanceEditor(0);
      const second = driver.createTapDanceEditor(1);
      const third = driver.createTapDanceEditor(2);

      expect(await first.renderedLabels()).toEqual(["KC_NO", "KC_NO", "KC_NO", "KC_NO"]);
      expect(first.timeout).toBe(200);
      expect(await second.renderedLabels()).toEqual(["KC_A", "KC_B", "KC_C", "KC_D"]);
      expect(second.timeout).toBe(200);
      expect(await third.renderedLabels()).toEqual(["KC_NO", "LCTL(KC_C)", "KC_NO", "KC_NO"]);
      expect(third.timeout).toBe(500);

      expect(third.trayKeycodesVisible).toBe(false);
      await third.selectSlot(0);
      expect(third.trayKeycodesVisible).toBe(true);
      await third.chooseKey("KC_A");
      expect(keyboard.tapDance[2]).toEqual([4, 0x0106, 0, 0, 500]);

      third.setTimeout(123);
      expect(keyboard.tapDance[2]).toEqual([4, 0x0106, 0, 0, 500]);
      expect(third.tabLabel).toBe("2*");
      expect(third.saveEnabled).toBe(true);

      third.setTimeout(500);
      expect(third.tabLabel).toBe("2");
      expect(third.saveEnabled).toBe(false);

      third.setTimeout(123);
      await third.save();
      expect(third.tabLabel).toBe("2");
      expect(third.saveEnabled).toBe(false);
      expect(keyboard.tapDance[2]).toEqual([4, 0x0106, 0, 0, 123]);

      third.setTimeout(321);
      expect(third.saveEnabled).toBe(true);
      expect(third.tabLabel).toBe("2*");
      third.revert();
      expect(third.saveEnabled).toBe(false);
      expect(third.tabLabel).toBe("2");
      expect(third.timeout).toBe(123);
      expect(keyboard.tapDance[2]).toEqual([4, 0x0106, 0, 0, 123]);
    });
  });
});
