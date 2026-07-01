// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QmkSettingsEditor, type QmkSettingsEditorService } from "../src/features/qmkSettings";

const schemaFixture = {
  tabs: [
    {
      name: "Magic",
      fields: [
        { type: "boolean", title: "Swap Caps", qsid: 21, width: 4, bit: 0 },
        { type: "boolean", title: "Treat Caps as Control", qsid: 21, width: 4, bit: 1 },
      ],
    },
    {
      name: "Tap-Hold",
      fields: [{ type: "integer", title: "Tapping Term", qsid: 7, min: 0, max: 10000, width: 2 }],
    },
    {
      name: "Unsupported",
      fields: [{ type: "integer", title: "Missing", qsid: 99, min: 0, max: 255, width: 1 }],
    },
  ],
};

interface MockQmkSettingsService extends QmkSettingsEditorService {
  querySupported: ReturnType<typeof vi.fn>;
  get: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  reset: ReturnType<typeof vi.fn>;
}

function service(values: Map<number, Uint8Array>, supported = [...values.keys()]): MockQmkSettingsService {
  return {
    querySupported: vi.fn(async (start: number) => supported.filter((qsid) => qsid > start).sort((a, b) => a - b)),
    get: vi.fn(async (qsid: number) => values.get(qsid)?.slice()),
    set: vi.fn(async (qsid: number, payload: Uint8Array) => {
      values.set(qsid, payload.slice());
      if (!supported.includes(qsid)) {
        supported.push(qsid);
      }
    }),
    reset: vi.fn(async () => {
      values.set(21, Uint8Array.of(0x00, 0x00, 0x00, 0x00));
      values.set(7, Uint8Array.of(0x2c, 0x01));
    }),
  };
}

describe("QmkSettingsEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads supported values and ignores unsupported schema qsids", async () => {
    const keyboard = service(new Map([[21, Uint8Array.of(0x01, 0x00, 0x00, 0x00)], [7, Uint8Array.of(0x34, 0x12)]]));

    render(<QmkSettingsEditor service={keyboard} schema={schemaFixture} />);

    expect(await screen.findByRole("tab", { name: "Magic" })).toBeInTheDocument();
    expect(screen.getByTestId("qmk-setting-21-Swap-Caps")).toBeChecked();
    expect(screen.getByTestId("qmk-setting-21-Treat-Caps-as-Control")).not.toBeChecked();
    expect(screen.queryByRole("tab", { name: "Unsupported" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Tap-Hold" }));
    expect(screen.getByTestId("qmk-setting-7-Tapping-Term")).toHaveValue(0x1234);
    expect(keyboard.get).not.toHaveBeenCalledWith(99);
  });

  it("marks dirty tabs, saves little-endian payloads, and clears dirty state", async () => {
    const keyboard = service(new Map([[21, Uint8Array.of(0x01, 0x00, 0x00, 0x00)], [7, Uint8Array.of(0x34, 0x12)]]));

    render(<QmkSettingsEditor service={keyboard} schema={schemaFixture} />);

    await screen.findByRole("tab", { name: "Magic" });
    fireEvent.click(screen.getByTestId("qmk-setting-21-Treat-Caps-as-Control"));
    expect(screen.getByRole("tab", { name: "Magic*" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Tap-Hold" }));
    fireEvent.change(screen.getByTestId("qmk-setting-7-Tapping-Term"), { target: { value: "258" } });
    expect(screen.getByRole("tab", { name: "Tap-Hold*" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(keyboard.set).toHaveBeenCalledWith(21, Uint8Array.of(0x03, 0x00, 0x00, 0x00)));
    await waitFor(() => expect(keyboard.set).toHaveBeenCalledWith(7, Uint8Array.of(0x02, 0x01)));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Tap-Hold" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("undo reverts local edits without writing", async () => {
    const keyboard = service(new Map([[21, Uint8Array.of(0x01, 0x00, 0x00, 0x00)], [7, Uint8Array.of(0x34, 0x12)]]));

    render(<QmkSettingsEditor service={keyboard} schema={schemaFixture} />);

    await screen.findByRole("tab", { name: "Magic" });
    fireEvent.click(screen.getByTestId("qmk-setting-21-Treat-Caps-as-Control"));
    expect(screen.getByRole("tab", { name: "Magic*" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(screen.getByRole("tab", { name: "Magic" })).toBeInTheDocument();
    expect(screen.getByTestId("qmk-setting-21-Treat-Caps-as-Control")).not.toBeChecked();
    expect(keyboard.set).not.toHaveBeenCalled();
  });

  it("reset calls service reset and reloads values", async () => {
    const keyboard = service(new Map([[21, Uint8Array.of(0x03, 0x00, 0x00, 0x00)], [7, Uint8Array.of(0x34, 0x12)]]));

    render(<QmkSettingsEditor service={keyboard} schema={schemaFixture} />);

    await screen.findByRole("tab", { name: "Magic" });
    expect(screen.getByTestId("qmk-setting-21-Treat-Caps-as-Control")).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));

    await waitFor(() => expect(keyboard.reset).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByTestId("qmk-setting-21-Swap-Caps")).not.toBeChecked());
    fireEvent.click(screen.getByRole("tab", { name: "Tap-Hold" }));
    expect(screen.getByTestId("qmk-setting-7-Tapping-Term")).toHaveValue(300);
  });

  it("renders unavailable state when no known supported fields remain", async () => {
    render(<QmkSettingsEditor service={service(new Map(), [123])} schema={schemaFixture} />);

    expect(await screen.findByText("QMK settings are unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
