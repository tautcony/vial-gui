export type HidTransportKind = "fake" | "hidraw" | "node-hid" | "webhid" | "unknown";
export type HidDeviceKind = "keyboard" | "bootloader" | "dummy" | "unknown";

export interface HidCollectionInfo {
  readonly usagePage: number;
  readonly usage: number;
}

export interface HidDeviceMetadata {
  readonly path: string;
  readonly vendorId: number;
  readonly productId: number;
  readonly manufacturerName: string;
  readonly productName: string;
  readonly serialNumber?: string;
  readonly releaseNumber?: number;
  readonly interfaceNumber?: number;
  readonly usagePage?: number;
  readonly usage?: number;
  readonly transport: HidTransportKind;
  readonly deviceKind?: HidDeviceKind;
  readonly reportLength?: number;
  readonly reportId?: number;
  readonly collections?: readonly HidCollectionInfo[];
}

export interface HidDeviceFilter {
  readonly vendorId?: number;
  readonly productId?: number;
  readonly usagePage?: number;
  readonly usage?: number;
}

export interface HidOpenOptions {
  readonly exclusive?: boolean;
  readonly reportLength?: number;
  readonly reportId?: number;
}

export interface HidReceiveOptions {
  readonly timeoutMs?: number;
  readonly reportLength?: number;
  readonly reportId?: number;
}

export interface HidDeviceConnection {
  readonly metadata: HidDeviceMetadata;
  readonly isOpen: boolean;
  send(report: Uint8Array): Promise<void>;
  receive(options?: HidReceiveOptions): Promise<Uint8Array>;
  close(): Promise<void>;
}

export interface HidService {
  enumerate(filters?: readonly HidDeviceFilter[]): Promise<readonly HidDeviceMetadata[]>;
  open(device: HidDeviceMetadata | string, options?: HidOpenOptions): Promise<HidDeviceConnection>;
}

export interface HidBridgeDeviceInfo {
  readonly path?: string | Uint8Array;
  readonly vendorId?: number;
  readonly vendor_id?: number;
  readonly productId?: number;
  readonly product_id?: number;
  readonly manufacturerName?: string;
  readonly manufacturer_string?: string;
  readonly productName?: string;
  readonly product_string?: string;
  readonly serialNumber?: string;
  readonly serial_number?: string;
  readonly releaseNumber?: number;
  readonly release_number?: number;
  readonly interfaceNumber?: number;
  readonly interface_number?: number;
  readonly usagePage?: number;
  readonly usage_page?: number;
  readonly usage?: number;
  readonly transport?: HidTransportKind;
  readonly deviceKind?: HidDeviceKind;
  readonly reportLength?: number;
  readonly reportId?: number;
  readonly collections?: readonly HidCollectionInfo[];
}

export interface HidBridgeConnection {
  write(report: Uint8Array): Promise<number> | number;
  read(length: number, timeoutMs?: number): Promise<Uint8Array> | Uint8Array;
  close(): Promise<void> | void;
}

export interface HidBridgeBackend {
  enumerate(): Promise<readonly HidBridgeDeviceInfo[]>;
  open(device: HidDeviceMetadata | string, options?: HidOpenOptions): Promise<HidBridgeConnection>;
}
