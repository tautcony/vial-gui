import type { ChangeEvent } from "react";
import type { DeviceState } from "./state";
import { formatDeviceTitle } from "./state";

export interface DeviceSelectorProps {
  readonly device: DeviceState;
  readonly showLinuxUdevHint?: boolean;
  readonly onRefresh: () => void;
  readonly onSelectDevice: (path: string) => void;
}

export function DeviceSelector({
  device,
  showLinuxUdevHint = false,
  onRefresh,
  onSelectDevice
}: DeviceSelectorProps) {
  const loading = device.status === "loading";
  const hasDevices = device.devices.length > 0;

  function handleSelect(event: ChangeEvent<HTMLSelectElement>): void {
    onSelectDevice((event.currentTarget as unknown as { readonly value: string }).value);
  }

  return (
    <section aria-label="Device selection" className="device-selector">
      <div className="device-selector__controls">
        <label htmlFor="device-selector">Keyboard</label>
        <select
          id="device-selector"
          aria-label="Keyboard"
          disabled={loading || !hasDevices}
          value={device.selectedPath ?? ""}
          onChange={handleSelect}
        >
          {!hasDevices ? <option value="">No keyboard</option> : null}
          {device.devices.map((hidDevice) => (
            <option key={hidDevice.path} value={hidDevice.path}>
              {formatDeviceTitle(hidDevice)}
            </option>
          ))}
        </select>
        <button type="button" onClick={onRefresh} disabled={loading}>
          Refresh
        </button>
      </div>
      {device.status === "empty" ? (
        <p role="status" className="device-selector__empty">
          No compatible keyboard detected.
          {showLinuxUdevHint ? " On Linux, install the Vial udev rules and reconnect the keyboard." : ""}
        </p>
      ) : null}
      {device.status === "error" && device.error !== undefined ? (
        <p role="alert" className="device-selector__error">
          {device.error}
        </p>
      ) : null}
    </section>
  );
}
