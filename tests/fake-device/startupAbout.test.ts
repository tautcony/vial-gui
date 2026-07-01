import { describe, expect, it } from "vitest";

import { createFakeAppServiceBundle } from "../../src/test";
import { loadFakeStartupAboutModel } from "../../src/test/fakeAppModel";

describe("fake startup and About Keyboard model", () => {
  it("enumerates and selects the fake Vial keyboard", async () => {
    const bundle = createFakeAppServiceBundle();
    const model = await loadFakeStartupAboutModel(bundle.services);

    expect(model.deviceOptions).toEqual(["Vial Testing Ltd Test Keyboard"]);
    expect(model.deviceOptions).toHaveLength(1);
    expect(model.selectedDeviceLabel).toBe("Vial Testing Ltd Test Keyboard");
    expect(model.selectedDevice.path).toBe("/magic/path/for/tests");
  });

  it("formats About Keyboard data from protocol responses", async () => {
    const bundle = createFakeAppServiceBundle();
    const model = await loadFakeStartupAboutModel(bundle.services);

    expect(model.about.title).toBe("About Vial Testing Ltd Test Keyboard");
    expect(model.about).toMatchObject({
      manufacturer: "Vial Testing Ltd",
      product: "Test Keyboard",
      path: "/magic/path/for/tests",
      vid: "DEAD",
      pid: "BEEF",
      viaProtocol: 9,
      vialProtocol: 6,
      keyboardUid: "F00DFACEDEADBEEF",
      macroEntries: 8,
      macroMemoryBytes: 512,
      macroDelays: "yes",
      complexMacroKeycodes: "yes",
      qmkSettings: "disabled in firmware"
    });
    expect(model.about.dynamic).toMatchObject({
      comboCount: 0,
      tapDanceCount: 0,
      keyOverrideCount: 0,
      altRepeatKeyCount: 0
    });
    expect(model.about.dynamic.supportedFeatures).toEqual(
      expect.arrayContaining(["caps_word", "layer_lock", "persistent_default_layer"])
    );
  });

  it("keeps legacy About Keyboard assertions visible in executable text", async () => {
    const bundle = createFakeAppServiceBundle();
    const aboutText = (await loadFakeStartupAboutModel(bundle.services)).about.text;

    expect(aboutText).toContain("Manufacturer: Vial Testing Ltd");
    expect(aboutText).toContain("Product: Test Keyboard");
    expect(aboutText).toContain("Path: /magic/path/for/tests");
    expect(aboutText).toContain("VID: DEAD");
    expect(aboutText).toContain("PID: BEEF");
    expect(aboutText).toContain("VIA protocol: 9");
    expect(aboutText).toContain("Vial protocol: 6");
    expect(aboutText).toContain("Keyboard ID: F00DFACEDEADBEEF");
    expect(aboutText).toContain("Macro entries: 8");
    expect(aboutText).toContain("Macro memory: 512 bytes");
    expect(aboutText).toContain("Macro delays: yes");
    expect(aboutText).toContain("Complex 2-byte macro keycodes: yes");
    expect(aboutText).toContain("Tap Dance: unsupported");
    expect(aboutText).toContain("Combos: unsupported");
    expect(aboutText).toContain("Key Override: unsupported");
    expect(aboutText).toContain("Alt Repeat Key: unsupported");
    expect(aboutText).toContain("Caps Word: yes");
    expect(aboutText).toContain("Layer Lock: yes");
    expect(aboutText).toContain("QMK Settings: disabled in firmware");
  });
});
