import type { AppServices, DesktopNativeBridgeService } from "../../services";

export interface FirmwareFlashActionResult {
  readonly ok: boolean;
  readonly message: string;
  readonly logs: readonly string[];
  readonly restoreRequested: boolean;
}

export async function flashFirmware(
  services: AppServices,
  request: Parameters<DesktopNativeBridgeService["firmware"]["flashFirmware"]>[0],
  onProgress?: Parameters<DesktopNativeBridgeService["firmware"]["flashFirmware"]>[1]
): Promise<FirmwareFlashActionResult> {
  const native = services.native as Partial<DesktopNativeBridgeService>;
  if (native.firmware === undefined) {
    throw new Error("Native firmware flashing is unavailable");
  }

  const attempts = Math.max(1, (request.retry ?? 0) + 1);
  let lastResult: Awaited<ReturnType<DesktopNativeBridgeService["firmware"]["flashFirmware"]>> | undefined;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    lastResult = await native.firmware.flashFirmware(request, onProgress);
    if (lastResult.ok) {
      return {
        ok: true,
        message: lastResult.message ?? "Firmware flash complete",
        logs: lastResult.logs ?? [],
        restoreRequested: lastResult.restoreRequested ?? Boolean(request.restoreAfterFlash)
      };
    }
  }

  return {
    ok: false,
    message: lastResult?.message ?? "Firmware flash failed",
    logs: lastResult?.logs ?? [],
    restoreRequested: lastResult?.restoreRequested ?? Boolean(request.restoreAfterFlash)
  };
}
