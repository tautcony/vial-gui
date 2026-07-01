import { describe, expect, it } from "vitest";

import {
  adaptReportForWrite,
  adaptReportFromRead,
  classifyHidDevice,
  createDummyHidMetadata,
  createHidBridgeService,
  DUMMY_KEYBOARD_PATH,
  matchesAnyFilter,
  matchesHidFilter,
  normalizeHidMetadata,
  VIAL_BOOTLOADER_SERIAL_MAGIC,
  VIAL_HID_USAGE,
  VIAL_HID_USAGE_PAGE,
  VIAL_KEYBOARD_SERIAL_MAGIC,
  type HidBridgeBackend,
  type HidBridgeConnection,
  type HidBridgeDeviceInfo,
  type HidDeviceFilter
} from "../../src/services";

class MemoryBridgeConnection implements HidBridgeConnection {
  readonly writes: Uint8Array[] = [];
  private closed = false;
  private readonly responses: Uint8Array[];

  constructor(responses: readonly Uint8Array[] = []) {
    this.responses = [...responses];
  }

  async write(report: Uint8Array): Promise<number> {
    this.writes.push(report.slice());
    return report.length;
  }

  async read(): Promise<Uint8Array> {
    return this.responses.shift() ?? new Uint8Array();
  }

  async close(): Promise<void> {
    this.closed = true;
  }
}

class MemoryBridgeBackend implements HidBridgeBackend {
  constructor(private readonly devices: readonly HidBridgeDeviceInfo[]) {}

  async enumerate(): Promise<readonly HidBridgeDeviceInfo[]> {
    return this.devices;
  }

  async open(): Promise<HidBridgeConnection> {
    return new MemoryBridgeConnection([Uint8Array.of(0x00, 0x11, 0x22, 0x33)]);
  }
}

describe("hid bridge", () => {
  it("classifies keyboard, bootloader, and dummy metadata", () => {
    expect(classifyHidDevice({ serialNumber: VIAL_KEYBOARD_SERIAL_MAGIC })).toBe("keyboard");
    expect(classifyHidDevice({ serialNumber: `x-${VIAL_BOOTLOADER_SERIAL_MAGIC}` })).toBe("bootloader");
    expect(classifyHidDevice({ path: DUMMY_KEYBOARD_PATH })).toBe("dummy");
    expect(classifyHidDevice({ usagePage: VIAL_HID_USAGE_PAGE, usage: VIAL_HID_USAGE })).toBe("keyboard");
  });

  it("normalizes raw descriptors and preserves bootloader and dummy metadata", () => {
    const bootloader = normalizeHidMetadata({
      path: "/boot",
      vendor_id: 1,
      product_id: 2,
      serial_number: VIAL_BOOTLOADER_SERIAL_MAGIC,
      manufacturer_string: "Boot",
      product_string: "Bootloader",
      transport: "unknown"
    });
    const dummy = createDummyHidMetadata();

    expect(bootloader).toMatchObject({
      deviceKind: "bootloader",
      reportLength: 64,
      productName: "Bootloader"
    });
    expect(dummy).toMatchObject({
      deviceKind: "dummy",
      path: DUMMY_KEYBOARD_PATH,
      reportLength: 32
    });
  });

  it("filters devices by vendor/product and usage", async () => {
    const devices: HidBridgeDeviceInfo[] = [
      { path: "/keyboard", vendor_id: 1, product_id: 2, usage_page: VIAL_HID_USAGE_PAGE, usage: VIAL_HID_USAGE },
      { path: "/boot", vendor_id: 1, product_id: 3, serial_number: VIAL_BOOTLOADER_SERIAL_MAGIC },
      { path: DUMMY_KEYBOARD_PATH, vendor_id: 0, product_id: 0, deviceKind: "dummy" }
    ];
    const service = createHidBridgeService(new MemoryBridgeBackend(devices), {
      includeDummyDevice: true,
      dummyDevice: createDummyHidMetadata()
    });

    const filtered = await service.enumerate([{ vendorId: 1, productId: 2 }]);
    expect(filtered.map((device) => device.path)).toEqual(["/keyboard"]);
    expect(matchesHidFilter(filtered[0]!, { vendorId: 1, productId: 2 })).toBe(true);
    expect(matchesAnyFilter(filtered[0]!, [{ usagePage: VIAL_HID_USAGE_PAGE, usage: VIAL_HID_USAGE }])).toBe(true);
  });

  it("adapts open send and receive payloads with report id handling", async () => {
    const service = createHidBridgeService(
      new MemoryBridgeBackend([
        { path: "/keyboard", vendor_id: 1, product_id: 2, serial_number: VIAL_KEYBOARD_SERIAL_MAGIC, usage_page: VIAL_HID_USAGE_PAGE, usage: VIAL_HID_USAGE }
      ])
    );
    const [device] = await service.enumerate();
    const connection = await service.open(device!);

    await connection.send(Uint8Array.of(0x01, 0x02, 0x03));
    const response = await connection.receive({ reportLength: 3, reportId: 0 });

    expect(adaptReportForWrite(Uint8Array.of(0x01, 0x02, 0x03), 3, 0)).toEqual(Uint8Array.of(0, 1, 2, 3));
    expect(adaptReportFromRead(Uint8Array.of(0, 0xaa, 0xbb, 0xcc), 3, 0)).toEqual(Uint8Array.of(0xaa, 0xbb, 0xcc));
    expect(response).toEqual(Uint8Array.of(0x11, 0x22, 0x33));
  });
});
