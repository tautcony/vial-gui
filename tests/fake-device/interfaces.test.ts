import { describe, expect, it } from "vitest";

import {
  createServiceProvider,
  type AppServices,
  type HidDeviceConnection,
  type HidDeviceMetadata,
  type HidService,
  type NativeBridgeService,
  withServices
} from "../../src/services";

class MemoryHidConnection implements HidDeviceConnection {
  readonly metadata: HidDeviceMetadata;
  private reports: Uint8Array[];
  private open = true;

  constructor(metadata: HidDeviceMetadata, reports: readonly Uint8Array[] = []) {
    this.metadata = metadata;
    this.reports = [...reports];
  }

  get isOpen(): boolean {
    return this.open;
  }

  async send(report: Uint8Array): Promise<void> {
    this.reports.push(report);
  }

  async receive(): Promise<Uint8Array> {
    return this.reports.shift() ?? new Uint8Array();
  }

  async close(): Promise<void> {
    this.open = false;
  }
}

function metadata(path: string): HidDeviceMetadata {
  return {
    path,
    vendorId: 0x1209,
    productId: 0x1337,
    manufacturerName: "Vial Testing Ltd",
    productName: "Test Keyboard",
    transport: "fake"
  };
}

function hidService(devices: readonly HidDeviceMetadata[]): HidService {
  return {
    async enumerate() {
      return devices;
    },
    async open(device) {
      const path = typeof device === "string" ? device : device.path;
      const found = devices.find((candidate) => candidate.path === path);

      if (!found) {
        throw new Error(`Unknown HID device: ${path}`);
      }

      return new MemoryHidConnection(found);
    }
  };
}

function nativeBridge(): NativeBridgeService {
  const textCache = new Map<string, string>();
  const binaryCache = new Map<string, Uint8Array>();

  return {
    dialogs: {
      async openFile() {
        return undefined;
      },
      async saveFile() {
        return undefined;
      }
    },
    files: {
      async readText(path) {
        return `text:${path}`;
      },
      async writeText() {},
      async readBinary() {
        return new Uint8Array();
      },
      async writeBinary() {}
    },
    cache: {
      async getText(key) {
        return textCache.get(key);
      },
      async setText(key, value) {
        textCache.set(key, value);
      },
      async getBinary(key) {
        return binaryCache.get(key);
      },
      async setBinary(key, value) {
        binaryCache.set(key, value);
      },
      async delete(key) {
        textCache.delete(key);
        binaryCache.delete(key);
      },
      async clear() {
        textCache.clear();
        binaryCache.clear();
      }
    },
    downloads: {
      async download(request) {
        return {
          path: request.destinationPath ?? "download.bin",
          bytesWritten: 0
        };
      }
    }
  };
}

function services(path: string): AppServices {
  return {
    hid: hidService([metadata(path)]),
    native: nativeBridge()
  };
}

describe("service interfaces for fake-device harness", () => {
  it("cover HID enumerate, open, send, receive, and close behavior", async () => {
    const appServices = services("/magic/path/for/tests");
    const [device] = await appServices.hid.enumerate();

    expect(device?.manufacturerName).toBe("Vial Testing Ltd");

    const connection = await appServices.hid.open(device?.path ?? "");

    expect(connection.isOpen).toBe(true);
    await connection.send(Uint8Array.of(0xfe, 0x01));
    expect(Array.from(await connection.receive())).toEqual([0xfe, 0x01]);

    await connection.close();
    expect(connection.isOpen).toBe(false);
  });

  it("supports native file, cache, and download stubs without DOM globals", async () => {
    const appServices = services("/native/path");

    await appServices.native.cache.setText("definition", "cached");
    expect(await appServices.native.cache.getText("definition")).toBe("cached");
    expect(await appServices.native.files.readText("layout.json")).toBe("text:layout.json");
    await expect(
      appServices.native.downloads.download({
        url: "https://example.invalid/firmware.bin",
        destinationPath: "firmware.bin"
      })
    ).resolves.toEqual({
      path: "firmware.bin",
      bytesWritten: 0
    });
  });

  it("allows tests to inject and restore complete service bundles", async () => {
    const provider = createServiceProvider(services("/real/path"));

    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/real/path");

    await withServices(provider, services("/fake/path"), async () => {
      expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/fake/path");
    });

    expect((await provider.getServices().hid.enumerate())[0]?.path).toBe("/real/path");
  });
});

