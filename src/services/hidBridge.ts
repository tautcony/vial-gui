import type {
  HidBridgeBackend,
  HidBridgeConnection,
  HidBridgeDeviceInfo,
  HidCollectionInfo,
  HidDeviceConnection,
  HidDeviceFilter,
  HidDeviceKind,
  HidDeviceMetadata,
  HidOpenOptions,
  HidReceiveOptions,
  HidService,
  HidTransportKind
} from "./hid";

export const VIAL_HID_USAGE_PAGE = 0xff60;
export const VIAL_HID_USAGE = 0x61;
export const VIAL_KEYBOARD_SERIAL_MAGIC = "vial:f64c2b3c";
export const VIAL_BOOTLOADER_SERIAL_MAGIC = "vibl:d4f8159c";
export const DUMMY_KEYBOARD_PATH = "/dummy/keyboard";
export const DEFAULT_KEYBOARD_REPORT_LENGTH = 32;
export const DEFAULT_KEYBOARD_REPORT_ID = 0;
export const DEFAULT_BOOTLOADER_REPORT_LENGTH = 64;

export type HidRawDeviceMetadata = HidBridgeDeviceInfo;

export interface HidBridgeServiceOptions {
  readonly transport?: HidTransportKind;
  readonly includeDummyDevice?: boolean;
  readonly dummyDevice?: HidDeviceMetadata;
}

export class HidBridgeService implements HidService {
  constructor(
    private readonly backend: HidBridgeBackend,
    private readonly options: HidBridgeServiceOptions = {}
  ) {}

  async enumerate(filters: readonly HidDeviceFilter[] = []): Promise<readonly HidDeviceMetadata[]> {
    const devices = (await this.backend.enumerate()).map((device) => normalizeHidMetadata(device, this.options));
    const withDummy = this.options.includeDummyDevice ? [...devices, this.options.dummyDevice ?? createDummyHidMetadata()] : devices;
    return withDummy.filter((device) => matchesAnyFilter(device, filters));
  }

  async open(device: HidDeviceMetadata | string, options: HidOpenOptions = {}): Promise<HidDeviceConnection> {
    const metadata = await this.resolveMetadata(device);
    const reportLength = options.reportLength ?? metadata.reportLength;
    const reportId = options.reportId ?? metadata.reportId;
    const openOptions: HidOpenOptions = {
      ...(options.exclusive === undefined ? {} : { exclusive: options.exclusive }),
      ...(reportLength === undefined ? {} : { reportLength }),
      ...(reportId === undefined ? {} : { reportId })
    };
    const rawConnection = await this.backend.open(metadata, openOptions);
    const openedMetadata: HidDeviceMetadata = {
      ...metadata,
      ...(reportLength === undefined ? {} : { reportLength }),
      ...(reportId === undefined ? {} : { reportId })
    };
    return new HidBridgeDeviceConnection(normalizeHidMetadata(openedMetadata, this.options), rawConnection);
  }

  private async resolveMetadata(device: HidDeviceMetadata | string): Promise<HidDeviceMetadata> {
    if (typeof device !== "string") {
      return normalizeHidMetadata(device, this.options);
    }

    const found = (await this.enumerate()).find((candidate) => candidate.path === device);
    if (found === undefined) {
      throw new Error(`Unknown HID device: ${device}`);
    }
    return found;
  }
}

export class HidBridgeDeviceConnection implements HidDeviceConnection {
  readonly metadata: HidDeviceMetadata;
  private open = true;

  constructor(
    metadata: HidDeviceMetadata,
    private readonly connection: HidBridgeConnection
  ) {
    this.metadata = normalizeHidMetadata(metadata);
  }

  get isOpen(): boolean {
    return this.open;
  }

  async send(report: Uint8Array): Promise<void> {
    this.requireOpen();
    const writable = adaptReportForWrite(report, this.metadata.reportLength, this.metadata.reportId);
    const written = await this.connection.write(writable);
    if (typeof written === "number" && written >= 0 && written !== writable.length) {
      throw new Error(`HID write wrote ${written} bytes, expected ${writable.length}`);
    }
  }

  async receive(options: HidReceiveOptions = {}): Promise<Uint8Array> {
    this.requireOpen();
    const reportLength = options.reportLength ?? this.metadata.reportLength ?? DEFAULT_KEYBOARD_REPORT_LENGTH;
    const raw = await this.connection.read(reportLength, options.timeoutMs);
    return adaptReportFromRead(raw, reportLength, options.reportId ?? this.metadata.reportId);
  }

  async close(): Promise<void> {
    if (!this.open) {
      return;
    }
    await this.connection.close();
    this.open = false;
  }

  private requireOpen(): void {
    if (!this.open) {
      throw new Error("HID device is closed");
    }
  }
}

export function createHidBridgeService(
  backend: HidBridgeBackend,
  options: HidBridgeServiceOptions = {}
): HidService {
  return new HidBridgeService(backend, options);
}

export function normalizeHidMetadata(
  raw: HidRawDeviceMetadata | HidDeviceMetadata,
  options: HidBridgeServiceOptions = {}
): HidDeviceMetadata {
  const source = raw as Record<string, unknown>;
  const path = pathToString((source.path as string | Uint8Array | undefined) ?? "");
  const vendorId = readNumber(source, "vendorId", "vendor_id", 0);
  const productId = readNumber(source, "productId", "product_id", 0);
  const serialNumber = readString(source, "serialNumber", "serial_number");
  const usagePage = readOptionalNumber(source, "usagePage", "usage_page");
  const usage = raw.usage;
  const explicitDeviceKind = readString(source, "deviceKind") as HidDeviceKind | undefined;
  const deviceKind =
    explicitDeviceKind ??
    classifyHidDevice({
      path,
      ...(serialNumber === undefined ? {} : { serialNumber }),
      ...(usagePage === undefined ? {} : { usagePage }),
      ...(usage === undefined ? {} : { usage })
    });
  const reportLength = readOptionalNumber(source, "reportLength") ?? defaultReportLength(deviceKind);
  const reportId = readOptionalNumber(source, "reportId") ?? DEFAULT_KEYBOARD_REPORT_ID;
  const releaseNumber = readOptionalNumber(source, "releaseNumber", "release_number");
  const interfaceNumber = readOptionalNumber(source, "interfaceNumber", "interface_number");

  return {
    path,
    vendorId,
    productId,
    manufacturerName: readString(source, "manufacturerName", "manufacturer_string") ?? "",
    productName: readString(source, "productName", "product_string") ?? "",
    ...(serialNumber === undefined ? {} : { serialNumber }),
    ...(releaseNumber === undefined ? {} : { releaseNumber }),
    ...(interfaceNumber === undefined ? {} : { interfaceNumber }),
    ...(usagePage === undefined ? {} : { usagePage }),
    ...(usage === undefined ? {} : { usage }),
    transport: raw.transport ?? options.transport ?? "unknown",
    deviceKind,
    reportLength,
    reportId,
    ...(Array.isArray(source.collections)
      ? {
          collections: (source.collections as readonly HidCollectionInfo[]).map((collection) => ({ ...collection }))
        }
      : {})
  };
}

export function classifyHidDevice(device: {
  readonly path?: string;
  readonly serialNumber?: string;
  readonly usagePage?: number;
  readonly usage?: number;
}): HidDeviceKind {
  if (device.path === DUMMY_KEYBOARD_PATH) {
    return "dummy";
  }
  if (device.serialNumber?.includes(VIAL_BOOTLOADER_SERIAL_MAGIC)) {
    return "bootloader";
  }
  if (
    device.serialNumber?.includes(VIAL_KEYBOARD_SERIAL_MAGIC) ||
    (device.usagePage === VIAL_HID_USAGE_PAGE && device.usage === VIAL_HID_USAGE)
  ) {
    return "keyboard";
  }
  return "unknown";
}

export function matchesHidFilter(device: HidDeviceMetadata, filter: HidDeviceFilter): boolean {
  return (
    (filter.vendorId === undefined || device.vendorId === filter.vendorId) &&
    (filter.productId === undefined || device.productId === filter.productId) &&
    (filter.usagePage === undefined || device.usagePage === filter.usagePage) &&
    (filter.usage === undefined || device.usage === filter.usage)
  );
}

export function matchesAnyFilter(device: HidDeviceMetadata, filters: readonly HidDeviceFilter[]): boolean {
  return filters.length === 0 || filters.some((filter) => matchesHidFilter(device, filter));
}

export function createDummyHidMetadata(): HidDeviceMetadata {
  return {
    path: DUMMY_KEYBOARD_PATH,
    vendorId: 0,
    productId: 0,
    manufacturerName: "",
    productName: "Dummy Keyboard",
    transport: "fake",
    deviceKind: "dummy",
    reportLength: DEFAULT_KEYBOARD_REPORT_LENGTH,
    reportId: DEFAULT_KEYBOARD_REPORT_ID
  };
}

export function adaptReportForWrite(
  report: Uint8Array,
  reportLength = DEFAULT_KEYBOARD_REPORT_LENGTH,
  reportId = DEFAULT_KEYBOARD_REPORT_ID
): Uint8Array {
  if (report.length === reportLength + 1 && report[0] === reportId) {
    return report.slice();
  }

  const output = new Uint8Array(reportLength + 1);
  output[0] = reportId;
  output.set(report.slice(0, reportLength), 1);
  return output;
}

export function adaptReportFromRead(
  report: Uint8Array,
  reportLength = DEFAULT_KEYBOARD_REPORT_LENGTH,
  reportId = DEFAULT_KEYBOARD_REPORT_ID
): Uint8Array {
  if (report.length === reportLength + 1 && report[0] === reportId) {
    return report.slice(1);
  }

  const output = new Uint8Array(reportLength);
  output.set(report.slice(0, reportLength));
  return output;
}

function defaultReportLength(kind: HidDeviceKind): number {
  return kind === "bootloader" ? DEFAULT_BOOTLOADER_REPORT_LENGTH : DEFAULT_KEYBOARD_REPORT_LENGTH;
}

function pathToString(path: string | Uint8Array): string {
  if (typeof path === "string") {
    return path;
  }
  return new TextDecoder().decode(path);
}

function readString(source: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string") {
      return value;
    }
  }
  return undefined;
}

function readNumber(source: Record<string, unknown>, key1: string, key2: string, fallback: number): number {
  const value = readOptionalNumber(source, key1, key2);
  return value ?? fallback;
}

function readOptionalNumber(source: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number") {
      return value;
    }
  }
  return undefined;
}
