import { describe, expect, it } from "vitest";

import { buildGetProtocolVersionCommand, buildSetKeycodeCommand } from "../../src/core/protocol/keyboard";
import { createServiceProvider, type AppServices } from "../../src/services";
import {
  createFakeAppServiceBundle,
  createFakeAppServiceProvider,
  createFakeNativeBridge,
  injectFakeAppServices,
  withFakeAppServices
} from "../../src/test";

function emptyServices(path: string): AppServices {
  return {
    hid: {
      async enumerate() {
        return [
          {
            path,
            vendorId: 0,
            productId: 0,
            manufacturerName: "Placeholder",
            productName: "Placeholder",
            transport: "fake"
          }
        ];
      },
      async open() {
        throw new Error("placeholder HID service cannot open devices");
      }
    },
    native: createFakeNativeBridge()
  };
}

describe("fake app service test helpers", () => {
  it("creates a fake service bundle with exposed keyboard and service handles", async () => {
    const bundle = createFakeAppServiceBundle({
      keyboardOptions: {
        layers: 2,
        rows: 2,
        cols: 2
      }
    });

    const [device] = await bundle.services.hid.enumerate();
    expect(device?.path).toBe("/magic/path/for/tests");
    expect(bundle.hid.keyboard).toBe(bundle.keyboard);

    const connection = await bundle.services.hid.open(device?.path ?? "");
    await connection.send(buildGetProtocolVersionCommand());
    expect((await connection.receive()).slice(0, 3)).toEqual(Uint8Array.of(0x01, 0x00, 0x09));

    await connection.send(buildSetKeycodeCommand(1, 0, 0, 0x001d));
    await connection.receive();
    expect(bundle.keyboard.keymap[1]?.[0]?.[0]).toBe(0x001d);
  });

  it("creates a provider initialized with fake services for app tests", async () => {
    const harness = createFakeAppServiceProvider();

    const [device] = await harness.provider.getServices().hid.enumerate();
    expect(device?.manufacturerName).toBe("Vial Testing Ltd");
    expect(harness.provider.getServices()).toBe(harness.services);
  });

  it("injects fake services into an existing provider and restores previous services", async () => {
    const provider = createServiceProvider(emptyServices("/real/path"));
    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/real/path");

    const injected = injectFakeAppServices(provider);
    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/magic/path/for/tests");

    injected.restore();
    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/real/path");
  });

  it("runs a callback with fake services and restores after failures or success", async () => {
    const provider = createServiceProvider(emptyServices("/real/path"));

    const result = await withFakeAppServices(provider, async ({ keyboard, services }) => {
      const [device] = await services.hid.enumerate();
      expect(device?.path).toBe("/magic/path/for/tests");
      keyboard.keymap[0]![0]![0] = 0x0004;
      return keyboard.keymap[0]?.[0]?.[0];
    });

    expect(result).toBe(0x0004);
    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/real/path");

    await expect(
      withFakeAppServices(provider, async () => {
        throw new Error("test failure");
      })
    ).rejects.toThrow("test failure");
    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/real/path");
  });

  it("provides native bridge stubs with in-memory files, cache, dialogs, and downloads", async () => {
    const native = createFakeNativeBridge({
      openFileResult: { paths: ["layout.json"] },
      saveFileResult: "saved-layout.json"
    });

    await native.files.writeText("layout.json", "{\"name\":\"fake\"}");
    expect(await native.files.readText("layout.json")).toBe("{\"name\":\"fake\"}");

    await native.files.writeBinary("definition.bin", Uint8Array.of(1, 2, 3));
    const binary = await native.files.readBinary("definition.bin");
    binary[0] = 9;
    expect(await native.files.readBinary("definition.bin")).toEqual(Uint8Array.of(1, 2, 3));

    await native.cache.setText("keyboard", "cached");
    await native.cache.setBinary("macro", Uint8Array.of(4, 5));
    expect(await native.cache.getText("keyboard")).toBe("cached");
    expect(await native.cache.getBinary("macro")).toEqual(Uint8Array.of(4, 5));

    await expect(native.dialogs.openFile({ title: "Open" })).resolves.toEqual({ paths: ["layout.json"] });
    await expect(native.dialogs.saveFile({ title: "Save" })).resolves.toBe("saved-layout.json");
    expect(native.openedFiles).toEqual([{ title: "Open" }]);
    expect(native.savedFiles).toEqual([{ title: "Save" }]);

    await expect(native.downloads.download({ url: "https://example.invalid/file.bin" })).resolves.toEqual({
      path: "download.bin",
      bytesWritten: 0
    });
    expect(native.downloadsRequested).toEqual([{ url: "https://example.invalid/file.bin" }]);
  });
});
