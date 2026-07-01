export interface NativeFileDialogFilter {
  readonly name: string;
  readonly extensions: readonly string[];
}

export interface NativeServiceErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly cause?: unknown;
}

export interface NativeOpenFileDialogOptions {
  readonly title?: string;
  readonly filters?: readonly NativeFileDialogFilter[];
  readonly allowMultiple?: boolean;
}

export interface NativeSaveFileDialogOptions {
  readonly title?: string;
  readonly defaultPath?: string;
  readonly filters?: readonly NativeFileDialogFilter[];
}

export interface NativeFileSelection {
  readonly paths: readonly string[];
}

export interface NativeFileDialogService {
  openFile(options?: NativeOpenFileDialogOptions): Promise<NativeFileSelection | undefined>;
  saveFile(options?: NativeSaveFileDialogOptions): Promise<string | undefined>;
}

export interface NativeFileSystemService {
  readText(path: string): Promise<string>;
  writeText(path: string, contents: string): Promise<void>;
  readBinary(path: string): Promise<Uint8Array>;
  writeBinary(path: string, contents: Uint8Array): Promise<void>;
}

export interface NativeCacheService {
  getText(key: string): Promise<string | undefined>;
  setText(key: string, value: string): Promise<void>;
  getBinary(key: string): Promise<Uint8Array | undefined>;
  setBinary(key: string, value: Uint8Array): Promise<void>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
}

export interface NativeDownloadRequest {
  readonly url: string;
  readonly destinationPath?: string;
  readonly cacheKey?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

export interface NativeDownloadResult {
  readonly path: string;
  readonly bytesWritten: number;
  readonly statusCode?: number;
}

export interface NativeDownloadService {
  download(request: NativeDownloadRequest): Promise<NativeDownloadResult>;
}

export type NativeAppPlatform = "windows" | "macos" | "linux" | "web" | "unknown";

export type NativeStartupStatus = "starting" | "ready" | "degraded" | "error";

export interface NativeAppInfo {
  readonly name: string;
  readonly version: string;
  readonly platform: NativeAppPlatform;
  readonly pythonVersion?: string;
  readonly qtVersion?: string;
  readonly nativeAvailable?: boolean;
  readonly startupStatus?: NativeStartupStatus;
  readonly startupError?: NativeServiceErrorInfo;
}

export interface NativeWindowGeometry {
  readonly x?: number;
  readonly y?: number;
  readonly width: number;
  readonly height: number;
  readonly maximized: boolean;
}

export interface NativeLifecycleService {
  getAppInfo(): Promise<NativeAppInfo>;
  getWindowGeometry(): Promise<NativeWindowGeometry | undefined>;
  setWindowGeometry(geometry: NativeWindowGeometry): Promise<void>;
  restart(): Promise<void>;
  quit(): Promise<void>;
}

export type NativeDeviceChangeReason =
  | "connected"
  | "disconnected"
  | "changed"
  | "refresh"
  | "hard-refresh"
  | "locked";

export interface NativeDeviceChangeEvent {
  readonly reason: NativeDeviceChangeReason;
  readonly devicePath?: string;
  readonly locked?: boolean;
  readonly hardRefresh?: boolean;
  readonly timestampMs: number;
}

export type NativeDeviceChangeListener = (event: NativeDeviceChangeEvent) => void;

export interface NativeDeviceWatchSubscription {
  unsubscribe(): Promise<void>;
}

export interface NativeDeviceWatchOptions {
  readonly pollingIntervalMs?: number;
  readonly hardRefresh?: boolean;
}

export interface NativeDeviceRefreshRequest {
  readonly hardRefresh?: boolean;
  readonly lockBeforeRefresh?: boolean;
}

export interface NativeDeviceWatchService {
  subscribe(
    listener: NativeDeviceChangeListener,
    options?: NativeDeviceWatchOptions
  ): Promise<NativeDeviceWatchSubscription>;
  refresh(request?: NativeDeviceRefreshRequest): Promise<void>;
  startPolling?(options?: NativeDeviceWatchOptions): Promise<void>;
  stopPolling?(): Promise<void>;
}

export type FirmwareFlashPhase =
  | "idle"
  | "preparing"
  | "flashing"
  | "verifying"
  | "restoring"
  | "complete"
  | "error";

export type FirmwareFlashLogLevel = "debug" | "info" | "warn" | "error";

export interface FirmwareFlashProgress {
  readonly phase: FirmwareFlashPhase;
  readonly bytesWritten?: number;
  readonly totalBytes?: number;
  readonly message?: string;
  readonly log?: string;
  readonly logLevel?: FirmwareFlashLogLevel;
  readonly retry?: number;
  readonly error?: NativeServiceErrorInfo;
}

export type FirmwareFlashProgressListener = (progress: FirmwareFlashProgress) => void;

export interface FirmwareFlashRequest {
  readonly firmwarePath: string;
  /**
   * Explicit device path to flash. For a keyboard handoff flow this should be
   * the bootloader path when the caller already knows it; otherwise the native
   * bridge is expected to locate the matching bootloader before flashing.
   */
  readonly devicePath?: string;
  /**
   * Native bootloader selector or identifier. Desktop hosts may map this to a
   * platform-specific backend while preserving the Vial bootloader protocol.
   */
  readonly bootloader?: string;
  /**
   * Number of additional end-to-end attempts after a failed native flash call.
   * Packet-level HID retries remain the native bridge's responsibility.
   */
  readonly retry?: number;
  /**
   * Optional path to a keymap/layout backup for post-flash restore.
   */
  readonly restoreKeymapPath?: string;
  /**
   * Mirrors Python's restore flow: enable insecure mode on first boot, wait for
   * the flashed keyboard to reappear, restore the saved layout, then lock it.
   */
  readonly restoreAfterFlash?: boolean;
}

export interface FirmwareFlashResult {
  readonly ok: boolean;
  readonly message?: string;
  readonly logs?: readonly string[];
  readonly error?: NativeServiceErrorInfo;
  readonly restoreRequested?: boolean;
}

export interface NativeFirmwareService {
  flashFirmware(
    request: FirmwareFlashRequest,
    onProgress?: FirmwareFlashProgressListener
  ): Promise<FirmwareFlashResult>;
}

export type MacroRecorderEventType = "press" | "release" | "tap" | "text";

export interface MacroRecorderEvent {
  readonly type: MacroRecorderEventType;
  readonly keycode?: number;
  readonly text?: string;
  readonly scanCode?: number;
  readonly nativeCode?: string;
  readonly modifiers?: readonly string[];
  readonly timestampMs: number;
}

export type MacroRecorderListener = (event: MacroRecorderEvent) => void;

export interface MacroRecorderSession {
  readonly isRecording: boolean;
  readonly platform: NativeAppPlatform;
  readonly privileged: boolean;
  stop(): Promise<void>;
}

export interface MacroRecorderStartOptions {
  readonly platform?: NativeAppPlatform;
  readonly requirePrivilege?: boolean;
}

export interface NativeMacroRecorderService {
  start(listener: MacroRecorderListener, options?: MacroRecorderStartOptions): Promise<MacroRecorderSession>;
  stop(): Promise<void>;
}

export interface NativeBootloaderService {
  rebootToBootloader(devicePath: string): Promise<void>;
  rebootDevice(devicePath: string): Promise<void>;
}

export interface NativeBridgeService {
  readonly dialogs: NativeFileDialogService;
  readonly files: NativeFileSystemService;
  readonly cache: NativeCacheService;
  readonly downloads: NativeDownloadService;
  readonly devices?: NativeDeviceWatchService;
}

export interface DesktopNativeBridgeService extends NativeBridgeService {
  readonly lifecycle: NativeLifecycleService;
  readonly firmware: NativeFirmwareService;
  readonly macroRecorder: NativeMacroRecorderService;
  readonly bootloader: NativeBootloaderService;
}
