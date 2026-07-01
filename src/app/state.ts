import type { EditorRegistryState } from "./editors";
import { createEditorRegistryState } from "./editors";
import type { AppSettingsState } from "./settings";
import { DEFAULT_APP_SETTINGS } from "./settings";
import type { DeviceState } from "../features/device/state";
import { DEFAULT_DEVICE_STATE } from "../features/device/state";

export type AppShellStatus = "starting" | "ready" | "busy" | "error";

export interface AppState {
  readonly status: AppShellStatus;
  readonly device: DeviceState;
  readonly editors: EditorRegistryState;
  readonly settings: AppSettingsState;
  readonly uiLocked: boolean;
  readonly error?: string;
}

export function createInitialAppState(overrides: Partial<AppState> = {}): AppState {
  return {
    status: "starting",
    device: DEFAULT_DEVICE_STATE,
    editors: createEditorRegistryState(),
    settings: DEFAULT_APP_SETTINGS,
    uiLocked: false,
    ...overrides
  };
}

