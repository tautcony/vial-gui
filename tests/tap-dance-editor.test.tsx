// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import type { FiveKeycodeEntry } from "../src/core/protocol/dynamicEntries";
import { TapDanceEditor, type TapDanceEditorService } from "../src/features/tapDance";

interface MockTapDanceService extends TapDanceEditorService {
  count: ReturnType<typeof vi.fn>;
  readEntry: ReturnType<typeof vi.fn>;
  writeEntry: ReturnType<typeof vi.fn>;
}

function service(entries: FiveKeycodeEntry[]): MockTapDanceService {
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

describe("TapDanceEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads entries and renders tab labels, key slots, and timeout", async () => {
    const keyboard = service([
      [4, 5, 6, 7, 200],
      [8, 9, 10, 11, 300],
    ]);

    render(<TapDanceEditor service={keyboard} registry={registry()} />);

    expect(await screen.findByRole("tab", { name: "0" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "1" })).toBeInTheDocument();
    expect(screen.getByTestId("tap-dance-slot-0")).toHaveTextContent("A");
    expect(screen.getByTestId("tap-dance-slot-1")).toHaveTextContent("B");
    expect(screen.getByLabelText("Tapping term (ms)")).toHaveValue(200);

    fireEvent.click(screen.getByRole("tab", { name: "1" }));
    expect(screen.getByTestId("tap-dance-slot-0")).toHaveTextContent("E");
    expect(screen.getByLabelText("Tapping term (ms)")).toHaveValue(300);
  });

  it("writes key slot changes immediately through the picker and updates the label", async () => {
    const keyboard = service([[4, 5, 6, 7, 200]]);

    render(<TapDanceEditor service={keyboard} registry={registry()} />);

    await screen.findByRole("tab", { name: "0" });
    fireEvent.click(screen.getByTestId("tap-dance-slot-1"));
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_Z"));

    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenCalledWith(0, [4, 0x001d, 6, 7, 200]));
    await waitFor(() => expect(screen.getByTestId("tap-dance-slot-1")).toHaveTextContent("Z"));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("tab", { name: "0" })).toBeInTheDocument();
  });

  it("marks timeout edits dirty, saves writes the draft, and revert discards later timeout edits", async () => {
    const keyboard = service([[4, 5, 6, 7, 200]]);

    render(<TapDanceEditor service={keyboard} registry={registry()} />);

    const timeout = await screen.findByLabelText("Tapping term (ms)");
    fireEvent.change(timeout, { target: { value: "321" } });

    expect(screen.getByRole("tab", { name: "0*" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(keyboard.writeEntry).toHaveBeenCalledWith(0, [4, 5, 6, 7, 321]));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeDisabled());
    expect(screen.getByRole("tab", { name: "0" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Tapping term (ms)"), { target: { value: "654" } });
    expect(screen.getByRole("tab", { name: "0*" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Revert" }));

    expect(screen.getByLabelText("Tapping term (ms)")).toHaveValue(321);
    expect(screen.getByRole("tab", { name: "0" })).toBeInTheDocument();
  });

  it("renders an unavailable state when there are no tap dance entries", async () => {
    render(<TapDanceEditor service={service([])} registry={registry()} />);

    expect(await screen.findByText("Tap Dance is unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
