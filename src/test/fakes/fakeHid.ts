import {
  createDummyHidMetadata,
  createHidBridgeService,
  type HidBridgeBackend,
  type HidBridgeConnection,
  type HidBridgeDeviceInfo,
  type HidDeviceConnection,
  type HidDeviceFilter,
  type HidDeviceMetadata,
  type HidService,
  normalizeHidMetadata
} from "../../services";
import { HID_REPORT_ID, HID_REPORT_LENGTH, HID_WRITE_LENGTH, type HidRawDeviceInfo } from "./types";
import { VirtualKeyboard } from "./virtualKeyboard";

export const FAKE_HIDRAW_DEVICE_INFO: HidRawDeviceInfo = {
  vendor_id: 0xdead,
  product_id: 0xbeef,
  serial_number: "vial:f64c2b3c",
  usage_page: 0xff60,
  usage: 0x61,
  path: "/magic/path/for/tests",
  manufacturer_string: "Vial Testing Ltd",
  product_string: "Test Keyboard"
};

export const FAKE_HID_METADATA: HidDeviceMetadata = {
  path: FAKE_HIDRAW_DEVICE_INFO.path,
  vendorId: FAKE_HIDRAW_DEVICE_INFO.vendor_id,
  productId: FAKE_HIDRAW_DEVICE_INFO.product_id,
  manufacturerName: FAKE_HIDRAW_DEVICE_INFO.manufacturer_string,
  productName: FAKE_HIDRAW_DEVICE_INFO.product_string,
  serialNumber: FAKE_HIDRAW_DEVICE_INFO.serial_number,
  usagePage: FAKE_HIDRAW_DEVICE_INFO.usage_page,
  usage: FAKE_HIDRAW_DEVICE_INFO.usage,
  transport: "fake",
  deviceKind: "keyboard",
  reportLength: HID_REPORT_LENGTH,
  reportId: HID_REPORT_ID
};

export const FAKE_BOOTLOADER_METADATA: HidDeviceMetadata = {
  ...FAKE_HID_METADATA,
  path: "/magic/path/for/bootloader",
  productName: "Bootloader",
  deviceKind: "bootloader",
  reportLength: 64,
  reportId: HID_REPORT_ID
};

export const FAKE_DUMMY_METADATA: HidDeviceMetadata = {
  ...createDummyHidMetadata(),
  manufacturerName: "Vial Testing Ltd",
  productName: "Dummy Keyboard",
  transport: "fake"
};

export class FakeHidRawDevice {
  readonly writes: Uint8Array[] = [];
  openedPath: string | undefined;
  closed = false;
  private lastMessage: Uint8Array | undefined;

  constructor(
    private readonly keyboard: VirtualKeyboard,
    private readonly deviceInfo: HidRawDeviceInfo = FAKE_HIDRAW_DEVICE_INFO
  ) {}

  open_path(path: string): void {
    if (path !== this.deviceInfo.path) {
      throw new Error(`unexpected fake HID path ${path}`);
    }
    this.openedPath = path;
    this.closed = false;
  }

  openPath(path: string): void {
    this.open_path(path);
  }

  close(): void {
    this.closed = true;
  }

  write(data: Uint8Array): number {
    if (data.length !== HID_WRITE_LENGTH) {
      throw new RangeError(`fake HID writes must be ${HID_WRITE_LENGTH} bytes`);
    }
    if (data[0] !== HID_REPORT_ID) {
      throw new Error(`fake HID report id must be ${HID_REPORT_ID}`);
    }
    this.writes.push(data.slice());
    this.lastMessage = data.slice(1);
    return data.length;
  }

  read(size: number, _timeoutMs?: number): Uint8Array {
    if (size !== HID_REPORT_LENGTH) {
      throw new RangeError(`fake HID reads must request ${HID_REPORT_LENGTH} bytes`);
    }
    if (this.lastMessage === undefined) {
      throw new Error("cannot read before writing a HID report");
    }
    return padReport(this.keyboard.process(this.lastMessage));
  }
}

class FakeHidRawConnection implements HidBridgeConnection {
  constructor(private readonly device: FakeHidRawDevice) {}

  async write(report: Uint8Array): Promise<number> {
    return this.device.write(report);
  }

  async read(length: number, timeoutMs?: number): Promise<Uint8Array> {
    return this.device.read(length, timeoutMs);
  }

  async close(): Promise<void> {
    this.device.close();
  }
}

class FakeHidBridgeBackend implements HidBridgeBackend {
  readonly devices: HidBridgeDeviceInfo[];

  constructor(
    private readonly keyboard: VirtualKeyboard,
    private readonly metadata: HidDeviceMetadata
  ) {
    this.devices = [
      {
        path: metadata.path,
        vendor_id: metadata.vendorId,
        product_id: metadata.productId,
        manufacturer_string: metadata.manufacturerName,
        product_string: metadata.productName,
        transport: "fake",
        ...(metadata.serialNumber === undefined ? {} : { serial_number: metadata.serialNumber }),
        ...(metadata.usagePage === undefined ? {} : { usage_page: metadata.usagePage }),
        ...(metadata.usage === undefined ? {} : { usage: metadata.usage })
      }
    ];
  }

  async enumerate(): Promise<readonly HidBridgeDeviceInfo[]> {
    return this.devices.map((device) => ({ ...device }));
  }

  async open(device: HidDeviceMetadata | string): Promise<HidBridgeConnection> {
    const path = typeof device === "string" ? device : device.path;
    const found = this.devices.find((candidate) => candidate.path === path);

    if (found === undefined) {
      throw new Error(`Unknown HID device: ${path}`);
    }

    const deviceInfo = normalizeHidMetadata(found);
    const raw = new FakeHidRawDevice(this.keyboard, metadataToRawDeviceInfo(deviceInfo));
    raw.openPath(deviceInfo.path);
    return new FakeHidRawConnection(raw);
  }
}

export class FakeHidService implements HidService {
  readonly keyboard: VirtualKeyboard;
  readonly metadata: HidDeviceMetadata;
  readonly connections: HidDeviceConnection[] = [];
  private readonly bridge: HidService;

  constructor(keyboard = new VirtualKeyboard(), metadata: HidDeviceMetadata = FAKE_HID_METADATA) {
    this.keyboard = keyboard;
    this.metadata = { ...metadata };
    this.bridge = createHidBridgeService(new FakeHidBridgeBackend(keyboard, this.metadata));
  }

  async enumerate(filters?: readonly HidDeviceFilter[]): Promise<readonly HidDeviceMetadata[]> {
    return this.bridge.enumerate(filters);
  }

  async open(device: HidDeviceMetadata | string): Promise<HidDeviceConnection> {
    const connection = await this.bridge.open(device, {
      ...(this.metadata.reportLength === undefined ? {} : { reportLength: this.metadata.reportLength }),
      ...(this.metadata.reportId === undefined ? {} : { reportId: this.metadata.reportId })
    });
    this.connections.push(connection);
    return connection;
  }
}

export class FakeHidRawTransport {
  readonly devices: FakeHidRawDevice[] = [];

  constructor(
    readonly keyboard = new VirtualKeyboard(),
    readonly deviceInfo: HidRawDeviceInfo = FAKE_HIDRAW_DEVICE_INFO
  ) {}

  enumerate(): HidRawDeviceInfo[] {
    return [{ ...this.deviceInfo }];
  }

  device(): FakeHidRawDevice {
    const device = new FakeHidRawDevice(this.keyboard, this.deviceInfo);
    this.devices.push(device);
    return device;
  }
}

export function createFakeHidService(keyboard = new VirtualKeyboard()): FakeHidService {
  return new FakeHidService(keyboard);
}

export function createFakeHidRawTransport(keyboard = new VirtualKeyboard()): FakeHidRawTransport {
  return new FakeHidRawTransport(keyboard);
}

function padReport(response: Uint8Array): Uint8Array {
  if (response.length > HID_REPORT_LENGTH) {
    throw new RangeError(`virtual keyboard returned ${response.length} bytes`);
  }
  const padded = new Uint8Array(HID_REPORT_LENGTH);
  padded.set(response);
  return padded;
}

function metadataToRawDeviceInfo(metadata: HidDeviceMetadata): HidRawDeviceInfo {
  return {
    vendor_id: metadata.vendorId,
    product_id: metadata.productId,
    serial_number: metadata.serialNumber ?? "",
    usage_page: metadata.usagePage ?? 0,
    usage: metadata.usage ?? 0,
    path: metadata.path,
    manufacturer_string: metadata.manufacturerName,
    product_string: metadata.productName
  };
}
