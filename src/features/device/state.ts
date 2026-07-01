import type { DynamicEntryCounts } from "../../core/protocol/dynamic";
import type { HidDeviceMetadata } from "../../services";

export type DeviceRefreshStatus = "idle" | "loading" | "ready" | "empty" | "error";

export interface KeyboardFeatureState {
  readonly viaProtocol?: number;
  readonly vialProtocol?: number;
  readonly keyboardUid?: bigint;
  readonly layerCount?: number;
  readonly macroCount?: number;
  readonly macroBufferSize?: number;
  readonly dynamic?: DynamicEntryCounts;
  readonly qmkSettingsEnabled: boolean;
  readonly capsWord: boolean;
  readonly layerLock: boolean;
}

export interface KeyboardMetadataState {
  readonly manufacturerName: string;
  readonly productName: string;
  readonly path: string;
  readonly vendorId: number;
  readonly productId: number;
  readonly title: string;
  readonly features: KeyboardFeatureState;
}

export interface SecurityState {
  readonly locked: boolean;
  readonly unlocking: boolean;
  readonly unlockProgress?: number;
  readonly unlockKeys: readonly (readonly [row: number, col: number])[];
  readonly error?: string;
}

export interface DeviceState {
  readonly devices: readonly HidDeviceMetadata[];
  readonly selectedPath?: string;
  readonly status: DeviceRefreshStatus;
  readonly error?: string;
  readonly keyboard?: KeyboardMetadataState;
  readonly security: SecurityState;
}

export const DEFAULT_SECURITY_STATE: SecurityState = {
  locked: true,
  unlocking: false,
  unlockKeys: []
};

export const DEFAULT_DEVICE_STATE: DeviceState = {
  devices: [],
  status: "idle",
  security: DEFAULT_SECURITY_STATE
};

export function formatDeviceTitle(device: HidDeviceMetadata): string {
  return `${device.manufacturerName} ${device.productName}`;
}

