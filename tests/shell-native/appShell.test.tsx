// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditorRegistryState } from "../../src/app/editors";
import { AppShell } from "../../src/app/AppShell";
import type { HidDeviceMetadata, HidService } from "../../src/services";
import { createServiceProvider } from "../../src/services";
import { createFakeAppServiceProvider } from "../../src/test";
import { FAKE_HID_METADATA, FakeHidService, VirtualKeyboard } from "../../src/test/fakes";
import { createFakeNativeBridge } from "../../src/test/nativeBridge";

describe("React app shell", () => {
  afterEach(() => {
    cleanup();
  });

  it("enumerates fake devices, shows refresh, selected title, and valid visible tabs", async () => {
    const bundle = createFakeAppServiceProvider();
    const refreshSpy = vi.spyOn(bundle.hid, "enumerate");
    const subscribeSpy = vi.spyOn(bundle.native.devices, "subscribe");
    const editors = createEditorRegistryState([
      { id: "keymap", label: "Keymap", visible: true, valid: true, dirty: false },
      { id: "layout", label: "Layout", visible: true, valid: false, dirty: false },
      { id: "macros", label: "Macros", visible: false, valid: true, dirty: false },
      { id: "combos", label: "Combos", visible: true, valid: true, dirty: false }
    ]);

    render(<AppShell serviceProvider={bundle.provider} editors={editors} />);

    expect(await screen.findByRole("heading", { name: "Vial Testing Ltd Test Keyboard" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Keyboard" })).toHaveDisplayValue("Vial Testing Ltd Test Keyboard");
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();

    const tablist = screen.getByRole("tablist", { name: "Keyboard editors" });
    expect(within(tablist).getByRole("tab", { name: "Keymap" })).toBeInTheDocument();
    expect(within(tablist).getByRole("tab", { name: "Combos" })).toBeInTheDocument();
    expect(within(tablist).queryByRole("tab", { name: "Layout" })).not.toBeInTheDocument();
    expect(within(tablist).queryByRole("tab", { name: "Macros" })).not.toBeInTheDocument();
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(subscribeSpy).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(bundle.native.deviceRefreshRequests).toEqual([{ hardRefresh: true }]));
  });

  it("keeps refresh locked after a locked native event and resumes after unlock", async () => {
    const bundle = createFakeAppServiceProvider();
    render(<AppShell serviceProvider={bundle.provider} />);

    await screen.findByRole("heading", { name: "Vial Testing Ltd Test Keyboard" });
    expect(bundle.hid.enumerate).toHaveBeenCalledTimes(1);

    bundle.native.emitDeviceChange({
      reason: "locked",
      locked: true,
      timestampMs: 1
    });
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(bundle.native.deviceRefreshRequests).toEqual([{ hardRefresh: true }]);
    expect(bundle.hid.enumerate).toHaveBeenCalledTimes(1);

    bundle.native.emitDeviceChange({
      reason: "locked",
      locked: false,
      timestampMs: 2
    });
    await waitFor(() => expect(bundle.hid.enumerate).toHaveBeenCalledTimes(2));
  });

  it("forwards hard refresh and reselects when the selected device disappears", async () => {
    const keyboard = new VirtualKeyboard();
    const first = { ...FAKE_HID_METADATA, path: "/first", productName: "First Keyboard" };
    const second = { ...FAKE_HID_METADATA, path: "/second", productName: "Second Keyboard" };
    const hid = new MultiDeviceFakeHidService(keyboard, [first, second]);
    const native = createFakeNativeBridge();
    const provider = createServiceProvider({
      hid,
      native
    });

    render(<AppShell serviceProvider={provider} />);

    expect(await screen.findByRole("heading", { name: "Vial Testing Ltd First Keyboard" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Keyboard" }), "/second");
    expect(screen.getByRole("heading", { name: "Vial Testing Ltd Second Keyboard" })).toBeInTheDocument();

    native.emitDeviceChange({
      reason: "hard-refresh",
      hardRefresh: true,
      timestampMs: 3
    });

    await waitFor(() => expect(hid.enumerate).toHaveBeenCalledTimes(2));

    hid.setDevices([first]);
    native.emitDeviceChange({
      reason: "disconnected",
      devicePath: "/second",
      timestampMs: 4
    });

    expect(await screen.findByRole("heading", { name: "Vial Testing Ltd First Keyboard" })).toBeInTheDocument();
  });

  it("shows a no-device state with an optional Linux udev hint", async () => {
    const provider = createServiceProvider({
      hid: new EmptyHidService(),
      native: createFakeNativeBridge()
    });

    render(<AppShell serviceProvider={provider} showLinuxUdevHint />);

    expect(await screen.findByText(/No compatible keyboard detected\./)).toHaveTextContent(
      "On Linux, install the Vial udev rules and reconnect the keyboard."
    );
    expect(screen.getByRole("combobox", { name: "Keyboard" })).toBeDisabled();
    expect(screen.queryByRole("tablist", { name: "Keyboard editors" })).not.toBeInTheDocument();
  });

  it("keeps the selected device when refresh still returns it and switches through the selector", async () => {
    const keyboard = new VirtualKeyboard();
    const first = { ...FAKE_HID_METADATA, path: "/first", productName: "First Keyboard" };
    const second = { ...FAKE_HID_METADATA, path: "/second", productName: "Second Keyboard" };
    const hid = new MultiDeviceFakeHidService(keyboard, [first, second]);
    const provider = createServiceProvider({
      hid,
      native: createFakeNativeBridge()
    });

    render(<AppShell serviceProvider={provider} />);

    expect(await screen.findByRole("heading", { name: "Vial Testing Ltd First Keyboard" })).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Keyboard" }), "/second");

    expect(screen.getByRole("heading", { name: "Vial Testing Ltd Second Keyboard" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await screen.findByRole("heading", { name: "Vial Testing Ltd Second Keyboard" })).toBeInTheDocument();
  });
});

class EmptyHidService implements HidService {
  async enumerate(): Promise<readonly HidDeviceMetadata[]> {
    return [];
  }

  async open(): Promise<never> {
    throw new Error("no fake devices");
  }
}

class MultiDeviceFakeHidService extends FakeHidService {
  private devices: readonly HidDeviceMetadata[];

  constructor(
    keyboard: VirtualKeyboard,
    devices: readonly HidDeviceMetadata[]
  ) {
    super(keyboard, devices[0]);
    this.devices = devices;
  }

  setDevices(devices: readonly HidDeviceMetadata[]): void {
    this.devices = devices;
  }

  async enumerate(): Promise<readonly HidDeviceMetadata[]> {
    return this.devices.map((device) => ({ ...device }));
  }
}
