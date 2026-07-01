import {
  buildGetUnlockStatusCommand,
  buildLockCommand,
  buildUnlockPollCommand,
  buildUnlockStartCommand
} from "../../core/protocol/keyboard";
import type { AppServices, DesktopNativeBridgeService, HidDeviceMetadata } from "../../services";

export interface UnlockStatus {
  readonly locked: boolean;
  readonly unlocking: boolean;
  readonly unlockKeys: readonly (readonly [row: number, col: number])[];
}

export interface SecurityActionResult {
  readonly status: UnlockStatus;
  readonly message: string;
}

export async function readUnlockStatus(services: AppServices, device: HidDeviceMetadata): Promise<UnlockStatus> {
  const response = await exchange(services, device, buildGetUnlockStatusCommand());
  return parseUnlockStatus(response);
}

export async function unlockKeyboard(services: AppServices, device: HidDeviceMetadata): Promise<SecurityActionResult> {
  const current = await readUnlockStatus(services, device);
  if (!current.locked) {
    return {
      status: current,
      message: "Keyboard is already unlocked."
    };
  }

  await exchange(services, device, buildUnlockStartCommand());
  const polled = parseUnlockPollResponse(await exchange(services, device, buildUnlockPollCommand()));
  const status = polled.locked ? { ...current, unlocking: polled.unlocking } : { ...current, locked: false, unlocking: false };

  return {
    status,
    message: status.locked ? "Unlock started. Hold the requested keys on the keyboard." : "Keyboard unlocked."
  };
}

export async function lockKeyboard(services: AppServices, device: HidDeviceMetadata): Promise<SecurityActionResult> {
  await exchange(services, device, buildLockCommand());
  const status = await readUnlockStatus(services, device);
  return {
    status,
    message: "Keyboard locked."
  };
}

export async function rebootToBootloader(
  services: AppServices,
  device: HidDeviceMetadata
): Promise<SecurityActionResult> {
  const unlockResult = await unlockKeyboard(services, device);
  const native = services.native as Partial<DesktopNativeBridgeService>;

  if (native.bootloader !== undefined) {
    await native.bootloader.rebootToBootloader(device.path);
  }

  return {
    status: unlockResult.status,
    message: "Rebooted to bootloader."
  };
}

async function exchange(services: AppServices, device: HidDeviceMetadata, command: Uint8Array): Promise<Uint8Array> {
  const connection = await services.hid.open(device);
  try {
    await connection.send(command);
    return connection.receive();
  } finally {
    await connection.close();
  }
}

function parseUnlockPollResponse(response: Uint8Array): Pick<UnlockStatus, "locked" | "unlocking"> {
  return {
    locked: (response[0] ?? 0) !== 1,
    unlocking: (response[1] ?? 0) !== 0
  };
}

function parseUnlockStatus(response: Uint8Array): UnlockStatus {
  return {
    locked: (response[0] ?? 0) !== 1,
    unlocking: (response[1] ?? 0) !== 0,
    unlockKeys: parseUnlockKeys(response)
  };
}

function parseUnlockKeys(response: Uint8Array): readonly (readonly [row: number, col: number])[] {
  const keys: Array<readonly [number, number]> = [];

  for (let offset = 2; offset + 1 < response.length; offset += 2) {
    const row = response[offset] ?? 0xff;
    const col = response[offset + 1] ?? 0xff;
    if (row === 0xff && col === 0xff) {
      continue;
    }
    keys.push([row, col]);
  }

  return keys;
}
