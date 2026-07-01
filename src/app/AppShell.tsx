import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createEditorRegistryState, type EditorRegistryState, type EditorTabState } from "./editors";
import { createInitialAppState, type AppState } from "./state";
import { DeviceSelector } from "../features/device/DeviceSelector";
import { DEFAULT_SECURITY_STATE, formatDeviceTitle, type DeviceState } from "../features/device/state";
import type { HidDeviceMetadata, ServiceProvider } from "../services";
import type { NativeDeviceChangeEvent, NativeDeviceWatchSubscription } from "../services/native";

export interface AppShellProps {
  readonly serviceProvider: ServiceProvider;
  readonly editors?: EditorRegistryState;
  readonly showLinuxUdevHint?: boolean;
}

export function AppShell({ serviceProvider, editors = createEditorRegistryState(), showLinuxUdevHint }: AppShellProps) {
  const selectedPathRef = useRef<string | undefined>(undefined);
  const deviceRefreshLockedRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const [appState, setAppState] = useState<AppState>(() =>
    createInitialAppState({
      status: "starting",
      editors
    })
  );

  const selectDevice = useCallback((path: string, devices: readonly HidDeviceMetadata[]): void => {
    const selectedDevice = devices.find((device) => device.path === path);
    selectedPathRef.current = selectedDevice?.path;

    setAppState((current) => ({
      ...current,
      status: selectedDevice === undefined ? "ready" : "ready",
      device: createReadyDeviceState(devices, selectedDevice)
    }));
  }, []);

  const loadDevices = useCallback(async (): Promise<void> => {
    setAppState((current) => {
      const { error: _error, ...deviceWithoutError } = current.device;
      return {
        ...current,
        status: "busy",
        device: {
          ...deviceWithoutError,
          status: "loading"
        }
      };
    });

    try {
      const devices = await serviceProvider.getServices().hid.enumerate();
      const previousPath = selectedPathRef.current;
      const selectedDevice =
        devices.find((device) => device.path === previousPath) ?? (devices.length > 0 ? devices[0] : undefined);
      selectedPathRef.current = selectedDevice?.path;

      setAppState((current) => ({
        ...current,
        status: "ready",
        device:
          selectedDevice === undefined
            ? {
                devices,
                status: "empty",
                security: DEFAULT_SECURITY_STATE
              }
            : createReadyDeviceState(devices, selectedDevice)
      }));
    } catch (error) {
      setAppState((current) => ({
        ...current,
        status: "error",
        device: {
          ...current.device,
          status: "error",
          error: error instanceof Error ? error.message : "Unable to refresh keyboards"
        }
      }));
    }
  }, [serviceProvider]);

  const requestDeviceRefresh = useCallback(async (): Promise<void> => {
    if (deviceRefreshLockedRef.current) {
      pendingRefreshRef.current = true;
      return;
    }

    const nativeDevices = serviceProvider.getServices().native.devices;
    if (nativeDevices === undefined) {
      await loadDevices();
      return;
    }

    await nativeDevices.refresh({ hardRefresh: true });
  }, [loadDevices, serviceProvider]);

  const handleNativeDeviceChange = useCallback(
    (event: NativeDeviceChangeEvent): void => {
      const wasLocked = deviceRefreshLockedRef.current;

      if (event.reason === "locked" || event.locked === true) {
        deviceRefreshLockedRef.current = true;
        pendingRefreshRef.current = false;
        return;
      }

      if (event.locked === false) {
        deviceRefreshLockedRef.current = false;
        if (pendingRefreshRef.current || wasLocked) {
          pendingRefreshRef.current = false;
          void loadDevices();
        }
        return;
      }

      if (deviceRefreshLockedRef.current) {
        pendingRefreshRef.current = true;
        return;
      }

      pendingRefreshRef.current = false;
      if (
        event.reason === "hard-refresh" ||
        event.reason === "refresh" ||
        event.reason === "connected" ||
        event.reason === "disconnected" ||
        event.reason === "changed"
      ) {
        void loadDevices();
      }
    },
    [loadDevices]
  );

  useEffect(() => {
    let subscription: NativeDeviceWatchSubscription | undefined;
    let cancelled = false;
    const nativeDevices = serviceProvider.getServices().native.devices;

    if (nativeDevices === undefined) {
      void loadDevices();
      return () => {};
    }

    void (async () => {
      subscription = await nativeDevices.subscribe((event) => {
        if (!cancelled) {
          handleNativeDeviceChange(event);
        }
      });

      if (cancelled) {
        await subscription.unsubscribe();
        return;
      }

      await requestDeviceRefresh();
    })();

    return () => {
      cancelled = true;
      void subscription?.unsubscribe();
    };
  }, [handleNativeDeviceChange, loadDevices, requestDeviceRefresh, serviceProvider]);

  const visibleTabs = useMemo(() => getVisibleTabs(appState), [appState]);
  const selectedTitle = appState.device.keyboard?.title ?? "No keyboard selected";

  return (
    <main className="app-shell">
      <header className="app-shell__header">
        <h1>{selectedTitle}</h1>
        <DeviceSelector
          device={appState.device}
          showLinuxUdevHint={showLinuxUdevHint ?? false}
          onRefresh={() => void requestDeviceRefresh()}
          onSelectDevice={(path) => selectDevice(path, appState.device.devices)}
        />
      </header>
      {visibleTabs.length > 0 ? (
        <section aria-label="Editors" className="app-shell__editors">
          <div role="tablist" aria-label="Keyboard editors">
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.id === appState.editors.activeEditorId}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <p role="status">Select a keyboard to edit its layout.</p>
      )}
    </main>
  );
}

function getVisibleTabs(appState: AppState): readonly EditorTabState[] {
  if (appState.device.status !== "ready" || appState.device.selectedPath === undefined) {
    return [];
  }

  return appState.editors.tabs.filter((tab) => tab.visible && tab.valid);
}

function createReadyDeviceState(
  devices: readonly HidDeviceMetadata[],
  selectedDevice: HidDeviceMetadata | undefined
): DeviceState {
  if (selectedDevice === undefined) {
    return {
      devices,
      status: "empty",
      security: DEFAULT_SECURITY_STATE
    };
  }

  return {
    devices,
    selectedPath: selectedDevice.path,
    status: "ready",
    security: {
      ...DEFAULT_SECURITY_STATE,
      locked: false
    },
    keyboard: {
      manufacturerName: selectedDevice.manufacturerName,
      productName: selectedDevice.productName,
      path: selectedDevice.path,
      vendorId: selectedDevice.vendorId,
      productId: selectedDevice.productId,
      title: formatDeviceTitle(selectedDevice),
      features: {
        qmkSettingsEnabled: false,
        capsWord: false,
        layerLock: false
      }
    }
  };
}
