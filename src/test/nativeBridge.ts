import type {
  DesktopNativeBridgeService,
  FirmwareFlashProgress,
  FirmwareFlashProgressListener,
  FirmwareFlashRequest,
  FirmwareFlashResult,
  MacroRecorderEvent,
  MacroRecorderSession,
  NativeBridgeService,
  NativeAppInfo,
  NativeDownloadRequest,
  NativeDownloadResult,
  NativeFileSelection,
  NativeWindowGeometry,
  NativeOpenFileDialogOptions,
  NativeSaveFileDialogOptions
} from "../services";
import type {
  NativeDeviceChangeEvent,
  NativeDeviceChangeListener,
  NativeDeviceRefreshRequest,
  NativeDeviceWatchOptions,
  NativeDeviceWatchService,
  MacroRecorderStartOptions
} from "../services/native";

export interface FakeNativeBridgeOptions {
  readonly openFileResult?: NativeFileSelection;
  readonly openFileResults?: readonly (NativeFileSelection | undefined)[];
  readonly saveFileResult?: string;
  readonly saveFileResults?: readonly (string | undefined)[];
  readonly downloadResult?:
    | NativeDownloadResult
    | string
    | Uint8Array
    | ((request: NativeDownloadRequest) => NativeDownloadResult | string | Uint8Array);
  readonly appInfo?: NativeAppInfo;
  readonly firmwareFlash?: {
    readonly logs?: readonly string[];
    readonly progress?: readonly FirmwareFlashProgress[];
    readonly failuresBeforeSuccess?: number;
    readonly error?: FirmwareFlashResult["error"];
    readonly result?: Partial<FirmwareFlashResult>;
  };
  readonly macroRecorder?: {
    readonly platform?: MacroRecorderStartOptions["platform"];
    readonly requirePrivilege?: boolean;
    readonly events?: readonly MacroRecorderEvent[];
  };
}

export interface FakeNativeBridge extends DesktopNativeBridgeService {
  readonly openedFiles: NativeOpenFileDialogOptions[];
  readonly savedFiles: NativeSaveFileDialogOptions[];
  readonly downloadsRequested: NativeDownloadRequest[];
  readonly deviceWatchOptions: NativeDeviceWatchOptions[];
  readonly deviceRefreshRequests: NativeDeviceRefreshRequest[];
  readonly devices: NativeDeviceWatchService;
  readonly bootloaderReboots: string[];
  readonly deviceReboots: string[];
  readonly firmwareRequests: FirmwareFlashRequest[];
  readonly macroRecorderEvents: MacroRecorderEvent[];
  readonly macroRecorderStartOptions: MacroRecorderStartOptions[];
  readonly macroRecorderStopCount: number;
  readonly textFiles: Map<string, string>;
  readonly binaryFiles: Map<string, Uint8Array>;
  readonly textCache: Map<string, string>;
  readonly binaryCache: Map<string, Uint8Array>;
  readonly firmwareFlashAttempts: number;
  emitDeviceChange(event: NativeDeviceChangeEvent): void;
  windowGeometry: NativeWindowGeometry | undefined;
  restarted: boolean;
  quitCalled: boolean;
}

export function createFakeNativeBridge(options: FakeNativeBridgeOptions = {}): FakeNativeBridge {
  const openedFiles: NativeOpenFileDialogOptions[] = [];
  const savedFiles: NativeSaveFileDialogOptions[] = [];
  const downloadsRequested: NativeDownloadRequest[] = [];
  const deviceWatchOptions: NativeDeviceWatchOptions[] = [];
  const deviceRefreshRequests: NativeDeviceRefreshRequest[] = [];
  const deviceListeners = new Set<NativeDeviceChangeListener>();
  const bootloaderReboots: string[] = [];
  const deviceReboots: string[] = [];
  const firmwareRequests: FirmwareFlashRequest[] = [];
  const macroRecorderEvents: MacroRecorderEvent[] = [];
  const macroRecorderStartOptions: MacroRecorderStartOptions[] = [];
  const textFiles = new Map<string, string>();
  const binaryFiles = new Map<string, Uint8Array>();
  const textCache = new Map<string, string>();
  const binaryCache = new Map<string, Uint8Array>();
  let firmwareFlashAttempts = 0;
  let windowGeometry: NativeWindowGeometry | undefined;
  let restarted = false;
  let quitCalled = false;
  const openFileResults = [...(options.openFileResults ?? [])];
  const saveFileResults = [...(options.saveFileResults ?? [])];
  const macroRecorderPresetEvents = [
    ...(options.macroRecorder?.events ?? [
      {
        type: "text",
        text: "",
        nativeCode: "FakeText",
        modifiers: [],
        timestampMs: 0
      } satisfies MacroRecorderEvent
    ])
  ];
  let macroRecorderStopCount = 0;
  let macroRecorderSession: MacroRecorderSession | undefined;

  return {
    openedFiles,
    savedFiles,
    downloadsRequested,
    deviceWatchOptions,
    deviceRefreshRequests,
    bootloaderReboots,
    deviceReboots,
    firmwareRequests,
    macroRecorderEvents,
    macroRecorderStartOptions,
    get macroRecorderStopCount() {
      return macroRecorderStopCount;
    },
    textFiles,
    binaryFiles,
    textCache,
    binaryCache,
    get firmwareFlashAttempts() {
      return firmwareFlashAttempts;
    },
    get windowGeometry() {
      return windowGeometry;
    },
    set windowGeometry(value) {
      windowGeometry = value;
    },
    get restarted() {
      return restarted;
    },
    set restarted(value) {
      restarted = value;
    },
    get quitCalled() {
      return quitCalled;
    },
    set quitCalled(value) {
      quitCalled = value;
    },
    emitDeviceChange(event) {
      for (const listener of deviceListeners) {
        listener(event);
      }
    },
    dialogs: {
      async openFile(dialogOptions = {}) {
        openedFiles.push(dialogOptions);
        if (openFileResults.length > 0) {
          return openFileResults.shift();
        }
        return options.openFileResult;
      },
      async saveFile(dialogOptions = {}) {
        savedFiles.push(dialogOptions);
        if (saveFileResults.length > 0) {
          return saveFileResults.shift();
        }
        return options.saveFileResult;
      }
    },
    files: {
      async readText(path) {
        return textFiles.get(path) ?? "";
      },
      async writeText(path, contents) {
        textFiles.set(path, contents);
      },
      async readBinary(path) {
        return binaryFiles.get(path)?.slice() ?? new Uint8Array();
      },
      async writeBinary(path, contents) {
        binaryFiles.set(path, contents.slice());
      }
    },
    cache: {
      async getText(key) {
        return textCache.get(key);
      },
      async setText(key, value) {
        textCache.set(key, value);
      },
      async getBinary(key) {
        return binaryCache.get(key)?.slice();
      },
      async setBinary(key, value) {
        binaryCache.set(key, value.slice());
      },
      async delete(key) {
        textCache.delete(key);
        binaryCache.delete(key);
      },
      async clear() {
        textCache.clear();
        binaryCache.clear();
      }
    },
    downloads: {
      async download(request) {
        downloadsRequested.push(request);
        const result =
          typeof options.downloadResult === "function" ? options.downloadResult(request) : options.downloadResult;
        if (typeof result === "string") {
          const path = request.destinationPath ?? "download.bin";
          textFiles.set(path, result);
          if (request.cacheKey !== undefined) {
            textCache.set(request.cacheKey, result);
          }
          return {
            path,
            bytesWritten: new TextEncoder().encode(result).byteLength
          };
        }
        if (result instanceof Uint8Array) {
          const path = request.destinationPath ?? "download.bin";
          const contents = result.slice();
          binaryFiles.set(path, contents);
          if (request.cacheKey !== undefined) {
            binaryCache.set(request.cacheKey, contents);
          }
          return {
            path,
            bytesWritten: contents.byteLength
          };
        }
        return result ?? {
          path: request.destinationPath ?? "download.bin",
          bytesWritten: 0
        };
      }
    },
    devices: {
      async subscribe(listener, watchOptions = {}) {
        deviceWatchOptions.push(watchOptions);
        deviceListeners.add(listener);

        return {
          async unsubscribe() {
            deviceListeners.delete(listener);
          }
        };
      },
      async refresh(request = {}) {
        deviceRefreshRequests.push(request);
        const event: NativeDeviceChangeEvent = {
          reason: request.hardRefresh ? "hard-refresh" : request.lockBeforeRefresh ? "locked" : "refresh",
          timestampMs: 0,
          ...(request.lockBeforeRefresh === undefined ? {} : { locked: request.lockBeforeRefresh }),
          ...(request.hardRefresh === undefined ? {} : { hardRefresh: request.hardRefresh })
        };
        for (const listener of deviceListeners) {
          listener(event);
        }
      },
      async startPolling(watchOptions = {}) {
        deviceWatchOptions.push(watchOptions);
      },
      async stopPolling() {
        await Promise.resolve();
      }
    },
    lifecycle: {
      async getAppInfo() {
        return (
          options.appInfo ?? {
            name: "Vial",
            version: "0.7-test",
            platform: "linux",
            pythonVersion: "3.x",
            qtVersion: "6.x",
            nativeAvailable: true,
            startupStatus: "ready"
          }
        );
      },
      async getWindowGeometry() {
        return windowGeometry;
      },
      async setWindowGeometry(geometry) {
        windowGeometry = geometry;
      },
      async restart() {
        restarted = true;
      },
      async quit() {
        quitCalled = true;
      }
    },
    firmware: {
      async flashFirmware(request, onProgress?: FirmwareFlashProgressListener) {
        firmwareRequests.push(request);
        firmwareFlashAttempts += 1;

        const flash = options.firmwareFlash;
        const restoring = request.restoreAfterFlash === true;
        const logs: string[] = [];

        const emit = (progress: FirmwareFlashProgress): void => {
          onProgress?.({
            ...progress,
            ...(request.retry === undefined ? {} : { retry: request.retry })
          });
        };

        emit({
          phase: "preparing",
          message: "Preparing firmware flash",
          log: "Preparing firmware flash",
          logLevel: "info"
        });

        for (const progress of flash?.progress ?? []) {
          emit(progress);
        }

        logs.push(...(flash?.logs ?? []));

        if (firmwareFlashAttempts <= (flash?.failuresBeforeSuccess ?? 0)) {
          const error = flash?.error ?? {
            code: "firmware.flash.failed",
            message: "Fake firmware flash failed"
          };
          emit({
            phase: "error",
            message: error.message,
            log: error.message,
            logLevel: "error",
            error
          });
          return {
            ok: false,
            message: error.message,
            logs: [...logs, error.message],
            error
          };
        }

        const completeMessage = flash?.result?.message ?? "Fake firmware flash complete";
        logs.push(completeMessage);
        emit({
          phase: restoring ? "restoring" : "complete",
          message: completeMessage,
          log: completeMessage,
          logLevel: "info"
        });

        return {
          ok: flash?.result?.ok ?? true,
          message: completeMessage,
          logs: flash?.result?.logs ?? logs,
          ...(flash?.result?.error === undefined ? {} : { error: flash.result.error }),
          ...(restoring ? { restoreRequested: true } : {})
        };
      }
    },
    macroRecorder: {
      async start(listener, recorderOptions: MacroRecorderStartOptions = {}) {
        const platform = recorderOptions.platform ?? options.macroRecorder?.platform ?? "linux";
        const requirePrivilege = recorderOptions.requirePrivilege ?? options.macroRecorder?.requirePrivilege ?? true;
        if (platform !== "windows" && platform !== "linux") {
          throw new Error(`Macro recorder is unavailable on ${platform}`);
        }
        macroRecorderStartOptions.push(recorderOptions);
        macroRecorderSession = {
          isRecording: true,
          platform,
          privileged: requirePrivilege,
          async stop() {
            macroRecorderStopCount += 1;
            macroRecorderSession = undefined;
          }
        };
        for (const event of macroRecorderPresetEvents) {
          macroRecorderEvents.push(event);
          listener(event);
        }
        return macroRecorderSession;
      },
      async stop() {
        macroRecorderStopCount += 1;
        macroRecorderSession = undefined;
      }
    },
    bootloader: {
      async rebootToBootloader(devicePath) {
        bootloaderReboots.push(devicePath);
      },
      async rebootDevice(devicePath) {
        deviceReboots.push(devicePath);
      }
    }
  };
}
