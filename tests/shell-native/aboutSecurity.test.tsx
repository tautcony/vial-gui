// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { AboutKeyboard, AboutVial, loadAboutKeyboardInfo, loadAboutVialInfo } from "../../src/features/about";
import { SecurityActions, lockKeyboard, rebootToBootloader, unlockKeyboard } from "../../src/features/security";
import { createFakeAppServiceBundle } from "../../src/test";

describe("about and security action surfaces", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders About Vial from the desktop native lifecycle contract", async () => {
    const bundle = createFakeAppServiceBundle({
      nativeOptions: {
        appInfo: {
          name: "Vial",
          version: "1.2.3",
          platform: "linux",
          pythonVersion: "3.11",
          qtVersion: "6.6"
        }
      }
    });

    const info = await loadAboutVialInfo(bundle.services);
    render(<AboutVial info={info} />);

    expect(screen.getByRole("heading", { name: "About Vial" })).toBeInTheDocument();
    expect(screen.getByText(/Vial 1\.2\.3/)).toHaveTextContent("Platform: linux");
    expect(screen.getByText(/Vial 1\.2\.3/)).toHaveTextContent("GNU General Public License v2.0");
  });

  it("renders About Keyboard from fake HID protocol responses", async () => {
    const bundle = createFakeAppServiceBundle();
    const info = await loadAboutKeyboardInfo(bundle.services);

    render(<AboutKeyboard info={info} />);

    expect(screen.getByRole("heading", { name: "About Vial Testing Ltd Test Keyboard" })).toBeInTheDocument();
    expect(screen.getByText(/Manufacturer: Vial Testing Ltd/)).toHaveTextContent("VID: DEAD");
    expect(screen.getByText(/Manufacturer: Vial Testing Ltd/)).toHaveTextContent("Keyboard ID: F00DFACEDEADBEEF");
    expect(screen.getByText(/Manufacturer: Vial Testing Ltd/)).toHaveTextContent("QMK Settings: disabled in firmware");
  });

  it("unlocks, locks, and reboots through action functions using fake services", async () => {
    const bundle = createFakeAppServiceBundle();
    const device = (await bundle.hid.enumerate())[0]!;

    bundle.keyboard.unlockStatus = 0;
    const unlockResult = await unlockKeyboard(bundle.services, device);
    expect(unlockResult.status.locked).toBe(true);
    expect(unlockResult.message).toContain("Unlock started");

    bundle.keyboard.unlockStatus = 1;
    const unlockedResult = await unlockKeyboard(bundle.services, device);
    expect(unlockedResult.status.locked).toBe(false);

    const lockResult = await lockKeyboard(bundle.services, device);
    expect(lockResult.status.locked).toBe(true);
    expect(bundle.keyboard.unlockStatus).toBe(0);

    bundle.keyboard.unlockStatus = 1;
    const rebootResult = await rebootToBootloader(bundle.services, device);
    expect(rebootResult.status.locked).toBe(false);
    expect(bundle.native.bootloaderReboots).toEqual(["/magic/path/for/tests"]);
  });

  it("exposes minimal React buttons for unlock, lock, and reboot", async () => {
    const bundle = createFakeAppServiceBundle();
    const device = (await bundle.hid.enumerate())[0]!;

    render(<SecurityActions services={bundle.services} device={device} />);

    await userEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Unlock started");

    bundle.keyboard.unlockStatus = 1;
    await userEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Keyboard is already unlocked"));

    await userEvent.click(screen.getByRole("button", { name: "Lock" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Keyboard locked. Locked"));

    bundle.keyboard.unlockStatus = 1;
    await userEvent.click(screen.getByRole("button", { name: "Reboot to bootloader" }));
    await waitFor(() => expect(bundle.native.bootloaderReboots).toEqual(["/magic/path/for/tests"]));
    expect(screen.getByRole("status")).toHaveTextContent("Rebooted to bootloader");
  });
});
