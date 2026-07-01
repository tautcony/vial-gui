import type { NativeWindowGeometry } from "../services";
import type { VialThemeName } from "./theme";

export interface AppSettingsState {
  readonly windowGeometry?: NativeWindowGeometry;
  readonly theme: VialThemeName;
  readonly keymapOverride: string;
}

export const DEFAULT_APP_SETTINGS: AppSettingsState = {
  theme: "Dark",
  keymapOverride: "QWERTY"
};

export interface AppSettingsStore {
  load(): Promise<AppSettingsState>;
  save(settings: AppSettingsState): Promise<void>;
  patch(patch: Partial<AppSettingsState>): Promise<AppSettingsState>;
}

