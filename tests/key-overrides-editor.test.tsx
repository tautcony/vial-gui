// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import { packKeyOverrideOptions, type KeyOverrideEntry, type KeyOverrideOptions } from "../src/core/protocol/dynamicEntries";
import { KeyOverridesEditor, type KeyOverridesEditorService } from "../src/features/keyOverrides";

interface MockKeyOverridesService extends KeyOverridesEditorService {
  count: ReturnType<typeof vi.fn>;
  readEntry: ReturnType<typeof vi.fn>;
  writeEntry: ReturnType<typeof vi.fn>;
}

function entry(overrides: Partial<KeyOverrideEntry> = {}): KeyOverrideEntry {
  return {
    trigger: 4,
    replacement: 5,
    layers: 1,
    triggerMods: 2,
    negativeModMask: 3,
    suppressedMods: 4,
    options: {
      activationTriggerDown: true,
      activationRequiredModDown: false,
      activationNegativeModUp: true,
      oneMod: false,
      noReregisterTrigger: true,
      noUnregisterOnOtherKeyDown: false,
      enabled: true,
    },
    ...overrides,
  };
}

function service(entries: KeyOverrideEntry[]): MockKeyOverridesService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn(async (index: number, nextEntry: KeyOverrideEntry) => {
      entries[index] = {
        ...nextEntry,
        options: typeof nextEntry.options === "number" ? nextEntry.options : { ...nextEntry.options },
      };
    }),
  };
}

function registry() {
  return createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16, tapDanceCount: 2 });
}

describe("KeyOverridesEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads and renders entry fields and option checkboxes", async () => {
    render(<KeyOverridesEditor service={service([entry()])} registry={registry()} />);

    expect(await screen.findByRole("tab", { name: "1" })).toBeInTheDocument();
    expect(screen.getByTestId("key-override-trigger-key")).toHaveTextContent("A");
    expect(screen.getByTestId("key-override-replacement-key")).toHaveTextContent("B");
    expect(screen.getByTestId("key-override-layers")).toHaveValue(1);
    expect(screen.getByTestId("key-override-triggerMods")).toHaveValue(2);
    expect(screen.getByTestId("key-override-negativeModMask")).toHaveValue(3);
    expect(screen.getByTestId("key-override-suppressedMods")).toHaveValue(4);
    expect(screen.getByTestId("key-override-option-activationTriggerDown")).toBeChecked();
    expect(screen.getByTestId("key-override-option-activationRequiredModDown")).not.toBeChecked();
    expect(screen.getByTestId("key-override-option-enabled")).toBeChecked();
    expect(screen.getByTestId("key-override-packed-options")).toHaveTextContent("149");
  });

  it("picker update for trigger or replacement writes the updated entry", async () => {
    const keyboard = service([entry()]);

    render(<KeyOverridesEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    fireEvent.click(screen.getByTestId("key-override-trigger-key"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_Z"));

    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenCalledWith(0, expect.objectContaining({ trigger: 0x001d })));
    await waitFor(() => expect(screen.getByTestId("key-override-trigger-key")).toHaveTextContent("Z"));

    fireEvent.click(screen.getByTestId("key-override-replacement-key"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_C"));

    await waitFor(() =>
      expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ trigger: 0x001d, replacement: 0x0006 })),
    );
    await waitFor(() => expect(screen.getByTestId("key-override-replacement-key")).toHaveTextContent("C"));
  });

  it("layer, mod, and option changes write immediately and pack to expected option bits", async () => {
    const keyboard = service([entry({ options: 0x80 })]);

    render(<KeyOverridesEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    fireEvent.change(screen.getByTestId("key-override-layers"), { target: { value: "11" } });
    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ layers: 11 })));

    fireEvent.change(screen.getByTestId("key-override-triggerMods"), { target: { value: "1" } });
    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ triggerMods: 1 })));

    fireEvent.change(screen.getByTestId("key-override-negativeModMask"), { target: { value: "2" } });
    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ negativeModMask: 2 })));

    fireEvent.change(screen.getByTestId("key-override-suppressedMods"), { target: { value: "4" } });
    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ suppressedMods: 4 })));

    fireEvent.click(screen.getByTestId("key-override-option-activationTriggerDown"));
    await waitFor(() => expect(screen.getByTestId("key-override-packed-options")).toHaveTextContent("129"));

    fireEvent.click(screen.getByTestId("key-override-option-activationNegativeModUp"));
    await waitFor(() => expect(screen.getByTestId("key-override-packed-options")).toHaveTextContent("133"));

    fireEvent.click(screen.getByTestId("key-override-option-noReregisterTrigger"));

    await waitFor(() => {
      const lastEntry = keyboard.writeEntry.mock.calls.at(-1)?.[1] as KeyOverrideEntry;
      expect(packKeyOverrideOptions(lastEntry.options as KeyOverrideOptions)).toBe(0x95);
      expect(screen.getByTestId("key-override-packed-options")).toHaveTextContent("149");
    });
  });

  it("switching entries updates displayed fields", async () => {
    const keyboard = service([
      entry({ trigger: 4, replacement: 5, layers: 1 }),
      entry({ trigger: 8, replacement: 9, layers: 12, triggerMods: 13 }),
    ]);

    render(<KeyOverridesEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    expect(screen.getByTestId("key-override-trigger-key")).toHaveTextContent("A");

    fireEvent.click(screen.getByRole("tab", { name: "2" }));

    expect(screen.getByTestId("key-override-trigger-key")).toHaveTextContent("E");
    expect(screen.getByTestId("key-override-replacement-key")).toHaveTextContent("F");
    expect(screen.getByTestId("key-override-layers")).toHaveValue(12);
    expect(screen.getByTestId("key-override-triggerMods")).toHaveValue(13);
  });

  it("renders an unavailable state when there are no key override entries", async () => {
    render(<KeyOverridesEditor service={service([])} registry={registry()} />);

    expect(await screen.findByText("Key overrides are unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
