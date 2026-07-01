// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import type { FiveKeycodeEntry } from "../src/core/protocol/dynamicEntries";
import { CombosEditor, type CombosEditorService } from "../src/features/combos";

interface MockCombosService extends CombosEditorService {
  count: ReturnType<typeof vi.fn>;
  readEntry: ReturnType<typeof vi.fn>;
  writeEntry: ReturnType<typeof vi.fn>;
}

function service(entries: FiveKeycodeEntry[]): MockCombosService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn(async (index: number, entry: FiveKeycodeEntry) => {
      entries[index] = [...entry] as FiveKeycodeEntry;
    }),
  };
}

function registry() {
  return createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16, tapDanceCount: 2 });
}

describe("CombosEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads entries and renders tab labels and five key slots", async () => {
    const keyboard = service([
      [4, 5, 6, 7, 8],
      [8, 9, 10, 11, 12],
    ]);

    render(<CombosEditor service={keyboard} registry={registry()} />);

    expect(await screen.findByRole("tab", { name: "1" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "2" })).toBeInTheDocument();
    expect(screen.getByTestId("combo-slot-0")).toHaveTextContent("Trigger 1");
    expect(screen.getByTestId("combo-slot-0")).toHaveTextContent("A");
    expect(screen.getByTestId("combo-slot-1")).toHaveTextContent("B");
    expect(screen.getByTestId("combo-slot-2")).toHaveTextContent("C");
    expect(screen.getByTestId("combo-slot-3")).toHaveTextContent("D");
    expect(screen.getByTestId("combo-slot-4")).toHaveTextContent("E");
  });

  it("choosing a slot and picker key writes the updated entry immediately and updates the label", async () => {
    const keyboard = service([[4, 5, 6, 7, 8]]);

    render(<CombosEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    fireEvent.click(screen.getByTestId("combo-slot-4-key"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_Z"));

    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenCalledWith(0, [4, 5, 6, 7, 0x001d]));
    await waitFor(() => expect(screen.getByTestId("combo-slot-4")).toHaveTextContent("Z"));
  });

  it("switching combo entries changes displayed labels", async () => {
    const keyboard = service([
      [4, 5, 6, 7, 8],
      [8, 9, 10, 11, 12],
    ]);

    render(<CombosEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    expect(screen.getByTestId("combo-slot-0")).toHaveTextContent("A");

    fireEvent.click(screen.getByRole("tab", { name: "2" }));

    expect(screen.getByTestId("combo-slot-0")).toHaveTextContent("E");
    expect(screen.getByTestId("combo-slot-4")).toHaveTextContent("I");
  });

  it("renders an unavailable state when there are no combo entries", async () => {
    render(<CombosEditor service={service([])} registry={registry()} />);

    expect(await screen.findByText("Combos are unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("preserves the masked wrapper when editing a masked inner key", async () => {
    const keyboard = service([[4, 5, 6, 0x0204, 8]]);

    render(<CombosEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "1" });
    expect(screen.getByTestId("combo-slot-3")).toHaveTextContent("LSft (kc)");
    expect(screen.getByTestId("combo-slot-3-mask")).toHaveTextContent("A");

    fireEvent.click(screen.getByTestId("combo-slot-3-mask"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));

    expect(screen.queryByTestId("keycode-picker-key-LSFT(kc)")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_D"));

    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenCalledWith(0, [4, 5, 6, 0x0207, 8]));
    await waitFor(() => expect(screen.getByTestId("combo-slot-3-mask")).toHaveTextContent("D"));
    expect(within(screen.getByTestId("combo-slot-3")).getByTestId("combo-slot-3-key")).toHaveTextContent("LSft (kc)");
  });
});
