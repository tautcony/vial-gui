// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import {
  packAltRepeatKeyOptions,
  type AltRepeatKeyEntry,
  type AltRepeatKeyOptions,
} from "../src/core/protocol/dynamicEntries";
import { AltRepeatKeyEditor, type AltRepeatKeyEditorService } from "../src/features/altRepeat";

interface MockAltRepeatKeyService extends AltRepeatKeyEditorService {
  count: ReturnType<typeof vi.fn>;
  readEntry: ReturnType<typeof vi.fn>;
  writeEntry: ReturnType<typeof vi.fn>;
}

function entry(overrides: Partial<AltRepeatKeyEntry> = {}): AltRepeatKeyEntry {
  return {
    keycode: 4,
    altKeycode: 5,
    allowedMods: 1,
    options: {
      defaultToThisAltKey: true,
      bidirectional: false,
      ignoreModHandedness: true,
      enabled: true,
    },
    ...overrides,
  };
}

function service(entries: AltRepeatKeyEntry[]): MockAltRepeatKeyService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn(async (index: number, nextEntry: AltRepeatKeyEntry) => {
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

describe("AltRepeatKeyEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads and renders entry fields and option checkboxes", async () => {
    render(<AltRepeatKeyEditor service={service([entry()])} registry={registry()} />);

    expect(await screen.findByRole("tab", { name: "1" })).toBeInTheDocument();
    expect(screen.getByTestId("alt-repeat-keycode-key")).toHaveTextContent("A");
    expect(screen.getByTestId("alt-repeat-altKeycode-key")).toHaveTextContent("B");
    expect(screen.getByTestId("alt-repeat-allowedMods")).toHaveValue(1);
    expect(screen.getByTestId("alt-repeat-option-defaultToThisAltKey")).toBeChecked();
    expect(screen.getByTestId("alt-repeat-option-bidirectional")).not.toBeChecked();
    expect(screen.getByTestId("alt-repeat-option-ignoreModHandedness")).toBeChecked();
    expect(screen.getByTestId("alt-repeat-option-enabled")).toBeChecked();
    expect(screen.getByTestId("alt-repeat-packed-options")).toHaveTextContent("13");
  });

  it("picker update for keycode or altKeycode writes the updated entry", async () => {
    const keyboard = service([entry()]);

    render(<AltRepeatKeyEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    fireEvent.click(screen.getByTestId("alt-repeat-keycode-key"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_Z"));

    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenCalledWith(0, expect.objectContaining({ keycode: 0x001d })));
    await waitFor(() => expect(screen.getByTestId("alt-repeat-keycode-key")).toHaveTextContent("Z"));

    fireEvent.click(screen.getByTestId("alt-repeat-altKeycode-key"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_C"));

    await waitFor(() =>
      expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ keycode: 0x001d, altKeycode: 0x0006 })),
    );
    await waitFor(() => expect(screen.getByTestId("alt-repeat-altKeycode-key")).toHaveTextContent("C"));
  });

  it("allowedMods and option changes write immediately and pack to expected option bits", async () => {
    const keyboard = service([entry({ options: 0x08, allowedMods: 0 })]);

    render(<AltRepeatKeyEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    fireEvent.change(screen.getByTestId("alt-repeat-allowedMods"), { target: { value: "3" } });
    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenLastCalledWith(0, expect.objectContaining({ allowedMods: 3 })));

    fireEvent.click(screen.getByTestId("alt-repeat-option-defaultToThisAltKey"));
    await waitFor(() => expect(screen.getByTestId("alt-repeat-packed-options")).toHaveTextContent("9"));

    fireEvent.click(screen.getByTestId("alt-repeat-option-ignoreModHandedness"));
    await waitFor(() => expect(screen.getByTestId("alt-repeat-packed-options")).toHaveTextContent("13"));

    await waitFor(() => {
      const lastEntry = keyboard.writeEntry.mock.calls.at(-1)?.[1] as AltRepeatKeyEntry;
      expect(packAltRepeatKeyOptions(lastEntry.options as AltRepeatKeyOptions)).toBe(0x0d);
    });
  });

  it("switching entries updates displayed fields", async () => {
    const keyboard = service([
      entry({ keycode: 4, altKeycode: 5, allowedMods: 1 }),
      entry({ keycode: 8, altKeycode: 9, allowedMods: 12 }),
    ]);

    render(<AltRepeatKeyEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    expect(screen.getByTestId("alt-repeat-keycode-key")).toHaveTextContent("A");

    fireEvent.click(screen.getByRole("tab", { name: "2" }));

    expect(screen.getByTestId("alt-repeat-keycode-key")).toHaveTextContent("E");
    expect(screen.getByTestId("alt-repeat-altKeycode-key")).toHaveTextContent("F");
    expect(screen.getByTestId("alt-repeat-allowedMods")).toHaveValue(12);
  });

  it("renders an unavailable state when there are no alt repeat key entries", async () => {
    render(<AltRepeatKeyEditor service={service([])} registry={registry()} />);

    expect(await screen.findByText("Alt repeat keys are unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
