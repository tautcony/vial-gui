import { useState } from "react";
import type { AppServices, HidDeviceMetadata } from "../../services";
import { lockKeyboard, rebootToBootloader, unlockKeyboard, type SecurityActionResult } from "./actions";

export interface SecurityActionsProps {
  readonly services: AppServices;
  readonly device: HidDeviceMetadata;
}

export function SecurityActions({ services, device }: SecurityActionsProps) {
  const [lastResult, setLastResult] = useState<SecurityActionResult | undefined>(undefined);

  async function run(action: () => Promise<SecurityActionResult>): Promise<void> {
    setLastResult(await action());
  }

  return (
    <section aria-label="Security actions" className="security-actions">
      <button type="button" onClick={() => void run(() => unlockKeyboard(services, device))}>
        Unlock
      </button>
      <button type="button" onClick={() => void run(() => lockKeyboard(services, device))}>
        Lock
      </button>
      <button type="button" onClick={() => void run(() => rebootToBootloader(services, device))}>
        Reboot to bootloader
      </button>
      {lastResult === undefined ? null : (
        <p role="status">
          {lastResult.message} {lastResult.status.locked ? "Locked" : "Unlocked"}
        </p>
      )}
    </section>
  );
}
