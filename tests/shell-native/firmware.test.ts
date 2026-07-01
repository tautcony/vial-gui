import { describe, expect, it } from "vitest";
import { flashFirmware } from "../../src/features/firmware";
import type { FirmwareFlashProgress } from "../../src/services";
import { createFakeAppServiceBundle } from "../../src/test";
import { createFakeNativeBridge } from "../../src/test/nativeBridge";

describe("firmware flashing bridge", () => {
  it("forwards progress, logs, errors, retries, bootloader path, and restore intent", async () => {
    const bundle = createFakeAppServiceBundle({
      nativeOptions: {
        firmwareFlash: {
          logs: ["bootloader ready", "writing blocks"],
          progress: [
            {
              phase: "flashing",
              bytesWritten: 32,
              totalBytes: 64,
              message: "Writing firmware blocks",
              log: "Writing firmware blocks",
              logLevel: "info"
            },
            {
              phase: "verifying",
              bytesWritten: 64,
              totalBytes: 64,
              message: "Verifying firmware image",
              log: "Verifying firmware image",
              logLevel: "info"
            }
          ]
        }
      }
    });
    const progress: FirmwareFlashProgress[] = [];

    const result = await flashFirmware(
      bundle.services,
      {
        firmwarePath: "firmware.vfw",
        devicePath: "/bootloader",
        bootloader: "dfu",
        retry: 1,
        restoreKeymapPath: "layout.vil",
        restoreAfterFlash: true
      },
      (event) => progress.push(event)
    );

    expect(result).toEqual({
      ok: true,
      message: "Fake firmware flash complete",
      logs: ["bootloader ready", "writing blocks", "Fake firmware flash complete"],
      restoreRequested: true
    });
    expect(bundle.native.firmwareRequests).toHaveLength(1);
    expect(bundle.native.firmwareRequests[0]).toMatchObject({
      firmwarePath: "firmware.vfw",
      devicePath: "/bootloader",
      bootloader: "dfu",
      retry: 1,
      restoreKeymapPath: "layout.vil",
      restoreAfterFlash: true
    });
    expect(bundle.native.firmwareFlashAttempts).toBe(1);
    expect(progress).toEqual([
      expect.objectContaining({ phase: "preparing", retry: 1 }),
      expect.objectContaining({ phase: "flashing", bytesWritten: 32, totalBytes: 64, retry: 1 }),
      expect.objectContaining({ phase: "verifying", bytesWritten: 64, totalBytes: 64, retry: 1 }),
      expect.objectContaining({ phase: "restoring", retry: 1 })
    ]);
  });

  it("retries failed flashes and preserves the last error when all attempts fail", async () => {
    const native = createFakeNativeBridge({
      firmwareFlash: {
        failuresBeforeSuccess: 3,
        error: {
          code: "firmware.flash.failed",
          message: "Fake firmware flash failed"
        }
      }
    });
    const progress: FirmwareFlashProgress[] = [];

    const first = await flashFirmware(
      {
        hid: createFakeAppServiceBundle().hid,
        native
      },
      {
        firmwarePath: "firmware.vfw",
        devicePath: "/bootloader",
        retry: 2,
        restoreAfterFlash: false
      },
      (event) => progress.push(event)
    );

    expect(first).toMatchObject({
      ok: false,
      message: "Fake firmware flash failed",
      logs: ["Fake firmware flash failed"]
    });
    expect(native.firmwareFlashAttempts).toBe(3);
    expect(progress[0]).toMatchObject({ phase: "preparing", retry: 2 });
    expect(progress[progress.length - 1]).toMatchObject({ phase: "error", retry: 2 });
  });
});
